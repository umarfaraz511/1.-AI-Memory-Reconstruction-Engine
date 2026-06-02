from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.models import Dataset
from app.schemas.schemas import AIInsightRequest
from app.services.ai_service import answer_data_question, generate_dataset_insights
from app.api.v1.endpoints.auth import get_current_user

router = APIRouter(prefix="/ai", tags=["AI Assistant"])


def _get_auth_user(request: Request, db: Session):
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing token")
    return get_current_user(auth.split(" ")[1], db)


@router.post("/ask")
def ask_ai(body: AIInsightRequest, request: Request, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    dataset = db.query(Dataset).filter(Dataset.id == body.dataset_id, Dataset.owner_id == user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")

    question = body.question or "Give me a comprehensive analysis of this dataset."
    answer = answer_data_question(
        question=question,
        stats_summary=dataset.stats_summary or {},
        column_info=dataset.column_info or {},
    )
    return {"question": question, "answer": answer, "dataset_id": body.dataset_id}


@router.post("/suggest-method")
def suggest_method(body: AIInsightRequest, request: Request, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    dataset = db.query(Dataset).filter(Dataset.id == body.dataset_id, Dataset.owner_id == user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")

    question = "Based on this dataset's characteristics, which reconstruction method should I use and why? Be specific."
    answer = answer_data_question(question, dataset.stats_summary or {}, dataset.column_info or {})
    return {"suggestion": answer, "dataset_id": body.dataset_id}
