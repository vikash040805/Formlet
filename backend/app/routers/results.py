from fastapi import APIRouter, Depends, Response

from ..database import read
from ..services import results

router = APIRouter()


@router.get("/forms/{id}/responses")
def responses(id: str, db=Depends(read)):
    return [results.serialize(r) for r in results.records(db, id)]


@router.get("/responses/{id}")
def individual(id: str, db=Depends(read)):
    return results.one(db, id)


@router.get("/forms/{id}/analytics")
def analytics(id: str, db=Depends(read)):
    return results.aggregate(results.records(db, id))


@router.get("/forms/{id}/export")
def export(id: str, db=Depends(read)):
    return Response(
        results.export(results.records(db, id)),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="responses.csv"'},
    )
