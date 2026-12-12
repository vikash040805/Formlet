from fastapi import HTTPException

from ..models import Question
from ..schemas import Patch, QuestionData
from .forms import detail, get, update


def draft(f):
    return [QuestionData.model_validate(q) for q in f.questions if not q.archived]


def save(db, f, revision, questions):
    patch = Patch(revision=revision, questions=questions)
    return detail(db, update(db, f, patch))


def append(db, id, revision, data):
    f = get(db, id)
    current = draft(f)
    if len(current) >= 100:
        raise HTTPException(422, "This form already has 100 questions.")
    return save(db, f, revision, [*current, data])


def modify(db, id, revision, changes=None):
    q = db.get(Question, id)
    if not q or q.archived:
        raise HTTPException(404, "Question not found.")
    f = get(db, q.form_id)
    items = draft(f)
    if changes is None:
        items.pop(q.position)
    else:
        items[q.position] = items[q.position].model_copy(
            update=changes.model_dump(exclude={"revision"}, exclude_none=True)
        )
    return save(db, f, revision, items)


def reorder(db, id, order):
    f = get(db, id)
    lookup = {q.id: q for q in draft(f)}
    if len(order.ids) != len(lookup) or set(order.ids) != lookup.keys():
        raise HTTPException(422, "Include every current question exactly once.")
    return save(db, f, order.revision, [lookup[k] for k in order.ids])
