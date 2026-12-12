from fastapi import APIRouter, Depends

from ..database import read, write
from ..schemas import Submission
from ..services.forms import public
from ..services.results import submit

router = APIRouter(prefix="/public/forms")


@router.get("/{key}")
def view(key: str, db=Depends(read)):
    return public(db, key).live


@router.post("/{key}/responses", status_code=201)
def respond(key: str, data: Submission, db=Depends(write)):
    return {"id": submit(db, public(db, key), data).id}
