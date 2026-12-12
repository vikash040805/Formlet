import os

from dotenv import load_dotenv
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


def read():
    with Session(engine) as session:
        session.execute(text("BEGIN"))
        yield session


def write():
    # Acquire the writer lock before checking revisions and idempotency keys.
    with Session(engine) as session, session.begin():
        session.execute(text("BEGIN IMMEDIATE"))
        yield session
