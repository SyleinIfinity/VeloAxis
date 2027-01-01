"""One consistent snapshot of a role's visible queue, page and unread counts."""

from sqlalchemy import Select, and_, func, select, true
from sqlalchemy.orm import Session

from app.modules.support import schemas as s
from app.modules.support.models import SupportAssignment as Assignment
from app.modules.support.models import SupportConversation as Conversation
from app.modules.support.models import SupportMessage as Message
from app.modules.users.models import InternalAccount


def conversation_page(
    db: Session,
    visible: Select[tuple[Conversation]],
    role: str,
    *,
    page: int,
    page_size: int,
    waiting: bool,
    legacy: bool,
) -> s.ConversationPage:
    activity = (
        Conversation.queued_at
        if waiting or legacy
        else func.coalesce(Conversation.last_message_at, Conversation.queued_at)
    )
    # Count only messages from the other side, after applying ownership and status.
    # Both the page and the totals use this same CTE, even for an empty final page.
    queue = (
        visible.with_only_columns(
            Conversation.id,
            activity.label("activity"),
            func.count(Message.id).label("unread"),
        )
        .select_from(Conversation)
        .outerjoin(
            Message,
            and_(
                Message.conversation_id == Conversation.id,
                Message.sender_type != role,
                Message.read_at.is_(None),
            ),
        )
        .group_by(Conversation.id)
        .cte("queue")
    )
    totals = (
        select(
            func.count().label("total"),
            func.coalesce(func.sum(queue.c.unread), 0).label("unread_total"),
        )
        .select_from(queue)
        .subquery()
    )
    fifo = waiting and not legacy
    window = (
        select(queue)
        .order_by(
            queue.c.activity.asc() if fifo else queue.c.activity.desc(), queue.c.id
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
        .subquery()
    )
    rows = (
        db.execute(
            select(
                totals,
                Conversation.id,
                Conversation.conversation_code,
                Conversation.version,
                Conversation.status,
                InternalAccount.full_name.label("staff_name"),
                window.c.unread,
            )
            .select_from(totals)
            .outerjoin(window, true())
            .outerjoin(Conversation, Conversation.id == window.c.id)
            .outerjoin(
                Assignment,
                and_(
                    Assignment.conversation_id == window.c.id,
                    Assignment.ended_at.is_(None),
                ),
            )
            .outerjoin(InternalAccount, InternalAccount.id == Assignment.staff_id)
            .order_by(
                window.c.activity.asc() if fifo else window.c.activity.desc(),
                window.c.id,
            )
        )
        .mappings()
        .all()
    )
    return s.ConversationPage(
        items=[
            s.Conversation.model_validate(row) for row in rows if row["id"] is not None
        ],
        page=page,
        page_size=page_size,
        total=rows[0]["total"],
        unread_total=rows[0]["unread_total"],
    )
