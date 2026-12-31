from datetime import UTC, datetime, timedelta
from uuid import uuid4

from sqlalchemy import event
from sqlalchemy.orm import Session

from app.core.codes import next_conversation_code
from app.modules.support import service
from app.modules.support.models import SupportConversation, SupportMessage
from tests.integration.test_accounts_03 import env as env

CUSTOMER = "/api/v1/support/conversations"
STAFF = "/api/v1/staff/support/conversations"
ADMIN = "/api/v1/admin/support/conversations"


def test_queue_past_100_single_query_and_stable_order(env):
    now = datetime.now(UTC)
    with Session(env.engine) as db:
        conversations = [
            SupportConversation(
                customer_id=env.ids["buyer"],
                conversation_code=next_conversation_code(db),
                queued_at=now - timedelta(minutes=200 - i),
            )
            for i in range(101)
        ]
        # Tie-break by ID, and keep an older conversation with a new message visible.
        conversations[100].queued_at = conversations[99].queued_at
        conversations[0].last_message_at = now + timedelta(minutes=1)
        db.add_all(conversations)
        db.flush()
        for c in (conversations[0], conversations[100]):
            db.add(
                SupportMessage(
                    conversation_id=c.id,
                    sender_type="CUSTOMER",
                    content="Tin chưa đọc",
                    idempotency_key=uuid4(),
                )
            )
        db.flush()

        def fetch(actor, status=None, number=1, size=100):
            statements = []

            def log_query(*args):
                statements.append(args[2])

            event.listen(env.engine, "before_cursor_execute", log_query)
            try:
                result = service.listing(db, actor, status, page=number, page_size=size)
            finally:
                event.remove(env.engine, "before_cursor_execute", log_query)
            assert len(statements) == 1
            return result

        buyer = service.Actor("CUSTOMER", env.ids["buyer"])
        first = fetch(buyer)
        assert (first.total, first.unread_total, len(first.items)) == (101, 0, 100)
        assert first.items[0].id == conversations[0].id
        second = fetch(buyer, number=2)
        assert len(second.items) == 1
        assert {c.id for c in first.items + second.items} == {
            c.id for c in conversations
        }
        missing = fetch(buyer, number=3)
        assert missing.total == 101 and missing.items == []
        waiting = fetch(buyer, "WAITING", size=1)
        assert waiting.items[0].id == conversations[0].id
        assert (
            fetch(buyer, "WAITING", number=2, size=1).items[0].id == conversations[1].id
        )
        assert fetch(service.Actor("CUSTOMER", env.ids["other"])).total == 0
        assert fetch(service.Actor("CUSTOMER", None)).total == 0
        assert len(service.listing(db, buyer, None)) == 100
        admin = service.Actor("ADMIN", env.ids["admin"])
        assert fetch(admin, "WAITING", size=1).unread_total >= 2
        assert fetch(admin, "WAITING", size=1, number=2_000_000).unread_total >= 2
        db.rollback()


def test_paged_conversation_endpoints_keep_permissions_and_legacy_shape(env):
    buyer = env.client("buyer")
    staff = env.client("staff")
    admin = env.client("admin")
    guest = env.anonymous
    assert guest.get(ADMIN, params={"page": 1}).status_code == 401
    assert guest.get(STAFF, params={"page": 1}).status_code == 401
    assert staff.get(ADMIN, params={"page": 1}).status_code == 403
    assert admin.get(STAFF, params={"page": 1}).status_code == 403
    for query in (
        {"page": 0},
        {"page_size": 101},
        {"page_size": 0},
        {"status": "OTHER"},
    ):
        assert buyer.get(CUSTOMER, params=query).status_code == 422

    personal = buyer.post(CUSTOMER, json={}).json()
    anonymous = guest.post(CUSTOMER, json={}).json()
    assert buyer.get(CUSTOMER).json() == [personal]
    assert guest.get(CUSTOMER, params={"page_size": 5}).json() == {
        "items": [anonymous],
        "total": 1,
        "page": 1,
        "page_size": 5,
        "unread_total": 0,
    }
    key = personal["id"]
    assert (
        buyer.post(
            CUSTOMER + "/" + key + "/messages",
            json={"content": "Chào cửa hàng", "idempotency_key": str(uuid4())},
        ).status_code
        == 200
    )
    waiting = {"status": "WAITING", "page": 1, "page_size": 100}
    for client, path in ((staff, STAFF), (admin, ADMIN)):
        queue = client.get(path, params=waiting).json()
        assert queue["unread_total"] >= 1
        assert next(c for c in queue["items"] if c["id"] == key)["unread"] == 1
    accepted = staff.post(STAFF + "/" + key + "/accept", json={"version": 1}).json()
    assert accepted["staff_name"] == "staff fixture"
    assert all(c["id"] != key for c in staff.get(STAFF, params=waiting).json()["items"])
    active = staff.get(STAFF, params={"status": "ACTIVE", "page": 1}).json()
    assert active == {
        "items": [accepted],
        "total": 1,
        "unread_total": 1,
        "page": 1,
        "page_size": 20,
    }
    assert buyer.get(CUSTOMER, params={"page": 1}).json()["items"][0]["unread"] == 0
    assert guest.get(CUSTOMER + "/" + key).status_code == 404
    assert (
        staff.post(STAFF + "/" + key + "/close", json={"version": 2}).status_code == 200
    )
    assert staff.get(STAFF, params={"status": "ACTIVE", "page": 1}).json()["total"] == 0
