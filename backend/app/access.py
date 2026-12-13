import hashlib
import os
import secrets

from fastapi import Header, HTTPException, Request, Response
from sqlalchemy import text
from sqlalchemy.orm import Session

from .database import engine
from .models import Workspace
from .seed import seed

demo = os.getenv("DEMO_MODE", "").lower() == "true"
password = os.getenv("ADMIN_PASSWORD", "")
production = bool(os.getenv("RENDER")) or os.getenv("ENVIRONMENT") == "production"
seed_data = os.getenv("SEED_DATA", "true").lower() == "true"

if demo and password:
    raise RuntimeError("Choose DEMO_MODE or ADMIN_PASSWORD, not both.")
if production and not demo and len(password) < 16:
    raise RuntimeError("Set ADMIN_PASSWORD to at least 16 characters.")


def creator(request: Request, response: Response, authorization: str = Header("")):
    if not demo:
        if password and not secrets.compare_digest(
            authorization.encode(), ("Bearer " + password).encode()
        ):
            raise HTTPException(401, "Enter your workspace password.")
        return

    # Keep public response links independent from the creator's browser session.
    token = request.cookies.get("formlet_demo", "")
    with Session(engine) as db, db.begin():
        if token:
            digest = hashlib.sha256(token.encode()).hexdigest()
            if db.get(Workspace, digest):
                request.state.workspace = digest
                return
        if request.url.path != "/api/forms":
            raise HTTPException(
                404, "Open the workspace in the browser that created this form."
            )
        token = secrets.token_urlsafe(32)
        digest = hashlib.sha256(token.encode()).hexdigest()
        db.execute(text("BEGIN IMMEDIATE"))
        db.add(Workspace(id=digest))
        db.flush()
        db.info["workspace"] = digest
        if seed_data:
            seed(db, demo=True)
        request.state.workspace = digest
        response.set_cookie(
            "formlet_demo",
            token,
            secure=production,
            httponly=True,
            samesite="lax",
            max_age=60 * 60 * 24 * 90,
            path="/api",
        )
