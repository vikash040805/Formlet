from fastapi import APIRouter, Depends

from ..database import read, write
from ..schemas import Create, Patch, Preferences, Version
from ..services import forms as service

router = APIRouter(prefix="/forms")


@router.get("")
def listing(db=Depends(read)):
    return service.listing(db)


@router.post("", status_code=201)
def create(data: Create, db=Depends(write)):
    return service.detail(db, service.create(db, data))


@router.get("/{id}")
def detail(id: str, db=Depends(read)):
    return service.detail(db, service.get(db, id))


@router.patch("/{id}")
def update(id: str, data: Patch, db=Depends(write)):
    return service.detail(db, service.update(db, service.get(db, id), data))


@router.delete("/{id}", status_code=204)
def delete(id: str, revision: int, db=Depends(write)):
    f = service.get(db, id)
    service.check(f, revision)
    db.delete(f)


@router.post("/{id}/duplicate", status_code=201)
def duplicate(id: str, db=Depends(write)):
    return service.detail(db, service.duplicate(db, service.get(db, id)))


@router.post("/{id}/publish")
def publish(id: str, data: Version, db=Depends(write)):
    f = service.get(db, id)
    service.publish(f, data.revision)
    return service.detail(db, f)


@router.post("/{id}/unpublish")
def unpublish(id: str, data: Version, db=Depends(write)):
    f = service.get(db, id)
    service.publish(f, data.revision, False)
    return service.detail(db, f)


@router.get("/{id}/questions")
def questions(id: str, db=Depends(read)):
    return service.content(service.get(db, id))["questions"]


@router.get("/{id}/settings")
def settings(id: str, db=Depends(read)):
    return service.content(service.get(db, id))["settings"]


@router.patch("/{id}/settings")
def preferences(id: str, revision: int, data: Preferences, db=Depends(write)):
    return update(id, Patch(revision=revision, settings=data), db)
