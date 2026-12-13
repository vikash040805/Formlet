import secrets
from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import JSON, ForeignKey, Index, UniqueConstraint
from sqlalchemy.orm import Mapped, relationship
from sqlalchemy.orm import mapped_column as col

from .database import Base


def uid():
    return str(uuid4())


def now():
    return datetime.now(UTC).replace(tzinfo=None)


def ref(table):
    return col(ForeignKey(table + ".id", ondelete="CASCADE"), index=True)


class Form(Base):
    __tablename__ = "forms"
    id: Mapped[str] = col(primary_key=True, default=uid)
    public_id: Mapped[str] = col(unique=True, default=lambda: secrets.token_urlsafe(12))
    title: Mapped[str]
    description: Mapped[str] = col(default="")
    cover: Mapped[int] = col(default=0)
    revision: Mapped[int] = col(default=1)
    created_at: Mapped[datetime] = col(default=now)
    updated_at: Mapped[datetime] = col(default=now, index=True)
    published_at: Mapped[datetime | None]
    # Frozen public definition, removed on unpublish.
    live: Mapped[dict | None] = col(JSON(none_as_null=True))
    settings: Mapped["Settings"] = relationship(passive_deletes="all")
    questions: Mapped[list["Question"]] = relationship(
        order_by="Question.position", passive_deletes="all"
    )


class Settings(Base):
    __tablename__ = "form_settings"
    id: Mapped[str] = col(primary_key=True, default=uid)
    form_id: Mapped[str] = col(ForeignKey("forms.id", ondelete="CASCADE"), unique=True)
    theme: Mapped[dict] = col(JSON)
    welcome: Mapped[dict] = col(JSON)
    thanks: Mapped[dict] = col(JSON)


class Question(Base):
    __tablename__ = "questions"
    id: Mapped[str] = col(primary_key=True, default=uid)
    form_id: Mapped[str] = ref("forms")
    title: Mapped[str]
    description: Mapped[str]
    type: Mapped[str]
    required: Mapped[bool]
    options: Mapped[list] = col(JSON)
    scale: Mapped[int]
    position: Mapped[int]
    archived: Mapped[bool] = col(default=False)
    created_at: Mapped[datetime] = col(default=now)
    updated_at: Mapped[datetime] = col(default=now, onupdate=now)
    __table_args__ = (Index("ix_question_order", "form_id", "archived", "position"),)


class Response(Base):
    __tablename__ = "responses"
    id: Mapped[str] = col(primary_key=True, default=uid)
    form_id: Mapped[str] = ref("forms")
    revision: Mapped[int]
    token: Mapped[str]
    submitted_at: Mapped[datetime] = col(default=now)
    complete: Mapped[bool] = col(default=True)
    answers: Mapped[list["Answer"]] = relationship(
        order_by="Answer.position", passive_deletes="all"
    )
    __table_args__ = (
        UniqueConstraint("form_id", "token"),
        Index("ix_submission", "form_id", "submitted_at"),
    )


class Answer(Base):
    __tablename__ = "answers"
    id: Mapped[str] = col(primary_key=True, default=uid)
    response_id: Mapped[str] = ref("responses")
    question_id: Mapped[str] = ref("questions")
    definition: Mapped[dict] = col(JSON)
    position: Mapped[int]
    value: Mapped[object | None] = col(JSON)
    created_at: Mapped[datetime] = col(default=now)
    __table_args__ = (UniqueConstraint("response_id", "question_id"),)


class Workspace(Base):
    """A browser-specific demo workspace. Only the cookie digest is stored."""

    __tablename__ = "workspaces"
    id: Mapped[str] = col(primary_key=True)
    created_at: Mapped[datetime] = col(default=now)


class FormOwner(Base):
    """An unowned form belongs to the original single-creator installation."""

    __tablename__ = "form_owners"
    form_id: Mapped[str] = col(ForeignKey("forms.id", ondelete="CASCADE"), primary_key=True)
    workspace_id: Mapped[str] = col(ForeignKey("workspaces.id"), index=True)
