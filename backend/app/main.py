import os
import secrets
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session

from .database import Base, engine
from .routers import forms, public, questions, results
from .seed import seed


@asynccontextmanager
async def lifespan(app):
    fresh = not inspect(engine).has_table("forms")
    Base.metadata.create_all(engine)
    if fresh and os.getenv("SEED_DATA", "true").lower() == "true":
        with Session(engine) as db, db.begin():
            db.execute(text("BEGIN IMMEDIATE"))
            seed(db)
    yield


password = os.getenv("ADMIN_PASSWORD", "")
if (os.getenv("RENDER") or os.getenv("ENVIRONMENT") == "production") and len(
    password
) < 16:
    raise RuntimeError("Set ADMIN_PASSWORD to at least 16 characters.")


def creator(authorization: str = Header("")):
    if password and not secrets.compare_digest(
        authorization.encode(), ("Bearer " + password).encode()
    ):
        raise HTTPException(401, "Enter your workspace password.")


app = FastAPI(title="Formlet", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("FRONTEND_ORIGINS", "http://localhost:3000").split(","),
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def no_cache(request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/health")
def health():
    return {"ok": True}


for router in [forms.router, results.router, questions.router]:
    app.include_router(router, prefix="/api", dependencies=[Depends(creator)])
app.include_router(public.router, prefix="/api")
