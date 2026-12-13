from fastapi import HTTPException
from sqlalchemy import func, select

from ..models import Form, FormOwner, Question, Response, Settings, now, uid
from ..schemas import Create, Preferences, QuestionData


def workspace_forms(db):
    scope = db.info.get("workspace")
    return (
        select(Form)
        .outerjoin(FormOwner, FormOwner.form_id == Form.id)
        .where(FormOwner.workspace_id == scope)
    )


def get(db, id):
    f = db.scalar(workspace_forms(db).where(Form.id == id))
    if not f:
        raise HTTPException(404, "Form not found.")
    return f


def public(db, key):
    f = db.scalar(select(Form).filter_by(public_id=key))
    if not f or not f.live:
        raise HTTPException(
            404, "This link is invalid or the form is no longer published."
        )
    if not f.live["questions"]:
        raise HTTPException(410, "This form has no questions.")
    return f


def summary(f, count):
    return dict(
        id=f.id,
        title=f.title,
        cover=f.cover,
        public_id=f.public_id,
        status="published" if f.live else "draft",
        revision=f.revision,
        live_revision=f.live["revision"] if f.live else None,
        updated_at=f.updated_at.isoformat() + "Z",
        responses=count,
    )


def listing(db):
    counts = (
        select(func.count(Response.id))
        .where(Response.form_id == Form.id)
        .scalar_subquery()
    )
    query = workspace_forms(db).add_columns(counts).order_by(Form.updated_at.desc())
    return [summary(f, n) for f, n in db.execute(query)]


def content(f):
    return dict(
        title=f.title,
        description=f.description,
        revision=f.revision,
        settings=Preferences.model_validate(f.settings).model_dump(),
        questions=[
            QuestionData.model_validate(q).model_dump()
            for q in f.questions
            if not q.archived
        ],
    )


def detail(db, f):
    return summary(
        f, db.scalar(select(func.count()).select_from(Response).filter_by(form_id=f.id))
    ) | content(f)


def replace_questions(db, f, questions):
    old = {q.id: q for q in f.questions}
    ids = {q.id for q in questions}
    if len(ids) != len(questions):
        raise HTTPException(422, "Question IDs must be unique.")
    if db.scalar(select(Question.id).where(Question.id.in_(ids - old.keys()))):
        raise HTTPException(409, "Question ID is already in use.")
    for q in old.values():
        q.archived = q.id not in ids
    for i, data in enumerate(questions):
        q = old.get(data.id)
        if not q:
            q = Question(id=data.id, archived=False)
            f.questions.append(q)
        for k, v in data.model_dump().items():
            setattr(q, k, v)
        q.position = i
    f.questions.sort(key=lambda q: q.position)


def create(db, data: Create):
    f = Form(
        title=data.title,
        description=data.description,
        cover=data.cover,
        settings=Settings(**data.settings.model_dump()),
    )
    db.add(f)
    replace_questions(db, f, data.questions)
    db.flush()
    if workspace := db.info.get("workspace"):
        db.add(FormOwner(form_id=f.id, workspace_id=workspace))
        db.flush()
    return f


def duplicate(db, f):
    d = content(f)
    d.pop("revision")
    d["cover"] = f.cover
    d["title"] = d["title"][:113] + " (copy)"
    for q in d["questions"]:
        q["id"] = uid()
    return create(db, Create(**d))


def check(f, revision):
    if revision != f.revision:
        raise HTTPException(
            409, "This form changed in another tab. Reload to see the latest version."
        )


def update(db, f, data):
    check(f, data.revision)
    if data.title is not None:
        f.title = data.title
    if data.description is not None:
        f.description = data.description
    if data.settings:
        for k, v in data.settings.model_dump().items():
            setattr(f.settings, k, v)
    if data.questions is not None:
        replace_questions(db, f, data.questions)
    f.revision += 1
    f.updated_at = now()
    db.flush()
    return f


def publish(f, revision, enable=True):
    check(f, revision)
    doc = content(f)
    if enable:
        if not doc["questions"]:
            raise HTTPException(422, "Add a question before publishing.")
        for i, q in enumerate(doc["questions"], 1):
            if not q["title"].strip():
                raise HTTPException(422, f"Give question {i} a title.")
            if q["type"] in ("choice", "dropdown"):
                labels = [x.strip().casefold() for x in q["options"]]
                if len(labels) < 2 or "" in labels or len(set(labels)) != len(labels):
                    raise HTTPException(
                        422,
                        f"Question {i} needs at least two distinct, nonempty options.",
                    )
    f.live = doc if enable else None
    f.published_at = now() if enable else None
    f.updated_at = now()
