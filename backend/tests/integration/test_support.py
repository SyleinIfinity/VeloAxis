from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.codes import next_employee_code
from app.core.config import Settings
from app.db.session import database_engine
from app.main import create_app
from app.modules.users.models import InternalAccount


def test_assignment_race_transfer_and_suspension(test_database_url):
    engine = database_engine(test_database_url.get_secret_value())
    with Session(engine) as db:
        seed = db.scalar(
            select(InternalAccount).where(InternalAccount.username == "staff")
        )
        people = []
        for _ in range(2):
            name = "support" + uuid4().hex[:12]
            staff = InternalAccount(
                employee_code=next_employee_code(db, "STAFF"),
                role_code="STAFF",
                created_by=seed.created_by,
                username=name,
                email=name + "@example.test",
                password_hash=seed.password_hash,
                full_name=name,
                status="ACTIVE",
                email_verified_at=seed.email_verified_at,
            )
            db.add(staff)
            db.flush()
            people.append((name, str(staff.id)))
        db.commit()
    engine.dispose()
    with ExitStack() as stack:

        def browser(user=None, password="Staff@123456"):
            client = stack.enter_context(
                TestClient(
                    create_app(
                        Settings(
                            _env_file=None,
                            app_env="test",
                            database_url=test_database_url,
                            cookie_secure=False,
                        )
                    )
                )
            )
            client.headers["X-Requested-With"] = "VeloAxis"
            if user:
                assert (
                    client.post(
                        "/api/v1/internal/auth/login",
                        json={"username": user, "password": password},
                    ).status_code
                    == 200
                )
            return client

        customer = browser()
        admin = browser("admin", "Admin@123456")
        staff = [browser(name) for name, _ in people]
        path = "/api/v1/support/conversations"
        c = customer.post(path, json={}).json()
        path += "/" + c["id"]
        work = path.replace("/support", "/staff/support")
        office = path.replace("/support", "/admin/support")
        assert admin.get(path).status_code == 404
        body = {"idempotency_key": str(uuid4()), "content": "Xin chào"}
        message = customer.post(path + "/messages", json=body).json()
        assert customer.post(path + "/messages", json=body).json() == message
        assert (
            customer.post(
                path + "/messages", json={**body, "content": "Khác"}
            ).status_code
            == 409
        )
        with ThreadPoolExecutor(2) as pool:
            replies = list(
                pool.map(
                    lambda tc: tc.post(work + "/accept", json={"version": 1}), staff
                )
            )
        codes = [r.status_code for r in replies]
        assert sorted(codes) == [200, 409]
        first = codes.index(200)
        second = 1 - first
        assert admin.get(office + "/messages").json() == [message]
        assert staff[first].get(work).json()["unread"] == 1
        assert (
            admin.patch(
                office + "/assignment",
                json={"staff_id": people[second][1], "reason": "Đổi ca", "version": 2},
            ).status_code
            == 200
        )
        assert staff[first].get(work + "/messages").status_code == 404
        assert (
            staff[second]
            .patch(work + "/read", json={"through": message["id"]})
            .status_code
            == 204
        )
        assert (
            staff[second]
            .post(
                work + "/messages",
                json={"content": "Chào bạn", "idempotency_key": str(uuid4())},
            )
            .status_code
            == 200
        )
        assert (
            len(
                customer.get(path + "/messages", params={"after": message["id"]}).json()
            )
            == 1
        )
        assert (
            admin.patch(
                "/api/v1/admin/staff/" + people[second][1],
                json={"version": 1, "status": "SUSPENDED", "reason": "Tạm khóa"},
            ).status_code
            == 200
        )
        assert staff[second].get(work + "/messages").status_code in (401, 403)
        assert customer.get(path).json()["status"] == "WAITING"
        assert (
            staff[first].post(work + "/accept", json={"version": 4}).status_code == 200
        )
        assert (
            staff[first].post(work + "/close", json={"version": 5}).status_code == 200
        )
        assert customer.get(path).json()["status"] == "CLOSED"
        assert len(customer.get(path + "/messages").json()) == 2
