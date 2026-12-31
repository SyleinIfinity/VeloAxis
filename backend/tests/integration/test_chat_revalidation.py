from uuid import UUID, uuid4

from sqlalchemy.orm import Session

from app.modules.auth.repository import revoke_customer_sessions
from app.modules.chatbot import router, service
from app.modules.chatbot.models import ChatSession
from app.modules.chatbot.schemas import ChatRequest
from app.modules.users.models import Customer
from tests.integration.test_accounts_03 import env as env


def test_recheck_customer_after_ambiguous_activity(env, monkeypatch):
    buyer = env.client("buyer")
    path = "/api/v1/chat"
    key = buyer.post(path, json={"message": "xe road"}).json()["session_id"]
    monkeypatch.setattr(env.app.state.settings, "ollama_url", "http://localhost")

    def expire(settings, activity):
        assert activity == "đi học"
        assert env.app.state.database_session.kw["bind"].pool.checkedout() == 0
        with Session(env.engine) as db:
            revoke_customer_sessions(db, env.ids["buyer"])
            db.commit()
        return "BIKE"

    monkeypatch.setattr(router, "classify", expire)
    response = buyer.post(
        path,
        json={
            "message": "Tôi cần đi học",
            "session_id": key,
            "request_id": str(uuid4()),
        },
    )
    assert response.status_code == 401
    history = env.client("buyer").get(path + "/sessions/" + key)
    assert len(history.json()) == 2


def test_archive_while_classifying_does_not_revive_the_chat(env, monkeypatch):
    buyer = env.client("buyer")
    path = "/api/v1/chat"
    key = buyer.post(path, json={"message": "xe road"}).json()["session_id"]
    monkeypatch.setattr(env.app.state.settings, "ollama_url", "http://localhost")

    def archive(settings, activity):
        assert activity == "chở đồ"
        assert env.app.state.database_session.kw["bind"].pool.checkedout() == 0
        with Session(env.engine) as db:
            service.archive(db, db.get(ChatSession, UUID(key)))
        return "ACCESSORY"

    monkeypatch.setattr(router, "classify", archive)
    response = buyer.post(path, json={"message": "chở đồ", "session_id": key})
    assert response.status_code == 404
    with Session(env.engine) as db:
        session = db.get(ChatSession, UUID(key))
        assert session.status == "ARCHIVED"
        assert len(service.history(db, session)) == 2


def test_duplicate_first_turn_finishing_during_inference_wins(env, monkeypatch):
    buyer = env.client("buyer")
    body = {"message": "đi học", "request_id": str(uuid4())}
    monkeypatch.setattr(env.app.state.settings, "ollama_url", "http://localhost")
    replies = []

    def retry_during_classification(settings, activity):
        assert activity == "đi học"
        assert env.app.state.database_session.kw["bind"].pool.checkedout() == 0
        # A second worker may finish the retry while the first is off the DB.
        with Session(env.engine) as db:
            actor = db.get(Customer, env.ids["buyer"])
            reply = service.chat(db, ChatRequest.model_validate(body), actor)
            replies.append(reply.model_dump(mode="json"))
        return "BIKE"

    monkeypatch.setattr(router, "classify", retry_during_classification)
    response = buyer.post("/api/v1/chat", json=body)
    assert response.status_code == 200
    assert replies == [response.json()]
    key = response.json()["session_id"]
    assert len(buyer.get("/api/v1/chat/sessions/" + key).json()) == 2
