import csv
import io
import json
import math
from collections import Counter

from fastapi import HTTPException
from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from ..models import Answer, Response
from .forms import get

EMAIL = TypeAdapter(EmailStr)


def validate(q, value):
    if value is None or isinstance(value, str) and not value.strip():
        if q["required"]:
            raise HTTPException(422, "A required answer is missing.")
        return None
    kind = q["type"]
    if kind == "rating":
        ok = type(value) is int and 1 <= value <= q["scale"]
    elif kind == "number":
        ok = (
            type(value) in (int, float)
            and abs(value) <= 9007199254740991
            and math.isfinite(value)
        )
    elif not isinstance(value, str):
        ok = False
    elif kind == "email":
        try:
            EMAIL.validate_python(value.strip())
            ok = len(value) <= 254
        except ValidationError:
            ok = False
    elif kind == "yesno":
        ok = value in ["Yes", "No"]
    elif kind in ("choice", "dropdown"):
        ok = value in q["options"]
    else:
        ok = len(value) <= (10000 if kind == "long" else 500)
    if not ok:
        raise HTTPException(422, f"Invalid answer for {q['title']}")
    return value


def submit(db, f, data):
    previous = db.scalar(
        select(Response).filter_by(form_id=f.id, token=str(data.token))
    )
    if previous:
        return previous
    if f.live["revision"] != data.revision:
        raise HTTPException(
            409, "This form has changed. Reload to answer the new version."
        )
    questions = f.live["questions"]
    if data.answers.keys() - {q["id"] for q in questions}:
        raise HTTPException(422, "Unknown question.")
    r = Response(form_id=f.id, revision=data.revision, token=str(data.token))
    for i, q in enumerate(questions):
        r.answers.append(
            Answer(
                question_id=q["id"],
                position=i,
                definition=q,
                value=validate(q, data.answers.get(q["id"])),
            )
        )
    db.add(r)
    db.flush()
    return r


def records(db, id):
    get(db, id)
    return db.scalars(
        select(Response)
        .filter_by(form_id=id)
        .options(selectinload(Response.answers))
        .order_by(Response.submitted_at.desc())
    ).all()


def serialize(r):
    return dict(
        id=r.id,
        revision=r.revision,
        submitted_at=r.submitted_at.isoformat() + "Z",
        answers=[dict(title=a.definition["title"], value=a.value) for a in r.answers],
    )


def one(db, id):
    r = db.get(Response, id)
    if not r:
        raise HTTPException(404, "Response not found.")
    get(db, r.form_id)
    return serialize(r)


def key(q):
    return json.dumps(q, sort_keys=True)


def aggregate(rows):
    groups = {}
    for r in rows:
        for a in r.answers:
            q = a.definition
            _, values = groups.setdefault(key(q), (q, []))
            if a.value is not None:
                values.append(a.value)
    items = []
    for q, values in groups.values():
        kind = q["type"]
        labels = (
            ["Yes", "No"]
            if kind == "yesno"
            else list(range(1, q["scale"] + 1))
            if kind == "rating"
            else q["options"]
            if kind in ("choice", "dropdown")
            else []
        )
        counts = Counter(values)
        items.append(
            dict(
                title=q["title"],
                type=kind,
                count=len(values),
                average=round(sum(values) / len(values), 2)
                if kind in ("rating", "number") and values
                else None,
                distribution=[dict(label=str(x), count=counts[x]) for x in labels],
                samples=[] if labels else values[:4],
                description=q["description"],
            )
        )
    return dict(
        total=len(rows), completed=sum(r.complete for r in rows), questions=items
    )


def safe(value):
    if isinstance(value, str) and (
        value.lstrip().startswith(("=", "+", "-", "@"))
        or value.startswith(("\t", "\r", "\n"))
    ):
        return "'" + value
    return value


def export(rows):
    data = io.StringIO(newline="")
    writer = csv.writer(data)
    cols = {key(a.definition): a.definition["title"] for r in rows for a in r.answers}
    writer.writerow(
        ["Response ID", "Submitted (UTC)", "Revision"]
        + [safe(f"{t} [{i}]") for i, t in enumerate(cols.values(), 1)]
    )
    for r in rows:
        values = {key(a.definition): a.value for a in r.answers}
        writer.writerow(
            [r.id, r.submitted_at.isoformat() + "Z", r.revision]
            + [safe(values.get(k)) for k in cols]
        )
    return "\ufeff" + data.getvalue()
