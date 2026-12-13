import os

from dotenv import load_dotenv
from fastapi import Request
from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, Session

load_dotenv()
engine = create_engine(
    os.getenv("DATABASE_URL", "sqlite:///./formlet.db"),
    connect_args={"check_same_thread": False, "timeout": 15},
)


@event.listens_for(engine, "connect")
def configure(db, _):
    db.execute("PRAGMA foreign_keys=ON")
    db.execute("PRAGMA journal_mode=WAL")


class Base(DeclarativeBase):
    pass


def read(request: Request):
    with Session(engine) as session:
        session.info["workspace"] = getattr(request.state, "workspace", None)
        session.execute(text("BEGIN"))
        yield session


def write(request: Request):
    # Acquire the writer lock before checking revisions and idempotency keys.
    with Session(engine) as session, session.begin():
        session.info["workspace"] = getattr(request.state, "workspace", None)
        session.execute(text("BEGIN IMMEDIATE"))
        yield session
