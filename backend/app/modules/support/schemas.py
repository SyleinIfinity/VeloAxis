from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class Start(BaseModel):
    chat_session_id: UUID | None = None


class Version(BaseModel):
    version: int = Field(ge=1)


class Assignment(Version):
    model_config = ConfigDict(str_strip_whitespace=True)
    staff_id: UUID
    reason: str = Field(min_length=2, max_length=255)


class Send(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    content: str = Field(min_length=1, max_length=2000)
    idempotency_key: UUID


class Read(BaseModel):
    through: int = Field(gt=0)


class Message(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    content: str
    sender_type: Literal["CUSTOMER", "STAFF"]
    created_at: datetime
    read_at: datetime | None


ConversationStatus = Literal["WAITING", "ACTIVE", "CLOSED"]


class Conversation(BaseModel):
    id: UUID
    conversation_code: str
    version: int
    status: ConversationStatus
    staff_name: str | None
    unread: int


class ConversationPage(BaseModel):
    items: list[Conversation]
    page: int
    page_size: int
    total: int
    unread_total: int
