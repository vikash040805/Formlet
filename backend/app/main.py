import os
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session

from .access import creator, demo, seed_data
from .database import Base, engine
from .routers import forms, public, questions, results
from .seed import seed


@asynccontextmanager
async def lifespan(app):
    fresh = not inspect(engine).has_table("forms")
    Base.metadata.create_all(engine)
    if fresh and seed_data and not demo:
        with Session(engine) as db, db.begin():
            db.execute(text("BEGIN IMMEDIATE"))
            seed(db)
    yield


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


@app.get("/api/health")
@app.get("/health")
def health():
    return {"ok": True}


for router in [forms.router, results.router, questions.router]:
    app.include_router(router, prefix="/api", dependencies=[Depends(creator)])
app.include_router(public.router, prefix="/api")
