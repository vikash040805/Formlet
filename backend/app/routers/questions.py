from fastapi import APIRouter, Depends

from ..database import write
from ..schemas import Order, QuestionData, QuestionPatch
from ..services import questions

router = APIRouter()


@router.post("/forms/{id}/questions", status_code=201)
def append(id: str, revision: int, data: QuestionData, db=Depends(write)):
    return questions.append(db, id, revision, data)


@router.patch("/questions/{id}")
def modify(id: str, changes: QuestionPatch, db=Depends(write)):
    return questions.modify(db, id, changes.revision, changes)


@router.delete("/questions/{id}")
def remove(id: str, revision: int, db=Depends(write)):
    return questions.modify(db, id, revision)


@router.put("/forms/{id}/questions/reorder")
def reorder(id: str, order: Order, db=Depends(write)):
    return questions.reorder(db, id, order)
