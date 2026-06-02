from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Request
from sqlalchemy.orm import Session
from typing import List, Optional
import pandas as pd
import io
from app.db.database import get_db
from app.models.models import Dataset, AuditLog
from app.schemas.schemas import DatasetResponse
from app.services.reconstruction_service import analyze_dataset
from app.services.ai_service import generate_dataset_insights
from app.api.v1.endpoints.auth import get_current_user

router = APIRouter(prefix="/datasets", tags=["Datasets"])


def _get_auth_user(request: Request, db: Session):
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing token")
    return get_current_user(auth.split(" ")[1], db)


@router.post("", response_model=DatasetResponse, status_code=201)
@router.post("/upload", response_model=DatasetResponse, status_code=201)
async def upload_dataset(
    request: Request,
    file: UploadFile = File(...),
    name: str = Form(...),
    description: Optional[str] = Form(None),
    db: Session = Depends(get_db),
):
    user = _get_auth_user(request, db)

    if not file.filename.endswith((".csv", ".xlsx", ".xls", ".json")):
        raise HTTPException(status_code=400, detail="Only CSV, Excel, and JSON files are supported")

    content = await file.read()
    file_size = len(content)

    try:
        if file.filename.endswith(".csv"):
            df = pd.read_csv(io.BytesIO(content))
        elif file.filename.endswith((".xlsx", ".xls")):
            df = pd.read_excel(io.BytesIO(content))
        elif file.filename.endswith(".json"):
            df = pd.read_json(io.BytesIO(content))
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Could not parse file: {str(e)}")

    column_info, stats_summary = analyze_dataset(df)

    dataset = Dataset(
        name=name,
        description=description,
        file_name=file.filename,
        file_size=file_size,
        row_count=int(df.shape[0]),
        column_count=int(df.shape[1]),
        missing_count=int(df.isnull().sum().sum()),
        missing_percentage=round(float(df.isnull().sum().sum() / (df.shape[0] * df.shape[1]) * 100), 2),
        column_info=column_info,
        stats_summary=stats_summary,
        owner_id=user.id,
    )
    db.add(dataset)
    db.commit()
    db.refresh(dataset)

    from app.api.v1.endpoints.jobs import store_dataset_in_memory
    store_dataset_in_memory(dataset.id, df)

    db.add(AuditLog(user_id=user.id, action="upload_dataset", resource_type="dataset",
                    resource_id=dataset.id, details={"file_name": file.filename}))
    db.commit()

    return DatasetResponse.model_validate(dataset)


@router.get("", response_model=List[DatasetResponse])
@router.get("/", response_model=List[DatasetResponse])
def list_datasets(
    request: Request,
    skip: int = 0,
    limit: int = 50,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
):
    user = _get_auth_user(request, db)
    q = db.query(Dataset).filter(Dataset.owner_id == user.id)
    if search:
        q = q.filter(Dataset.name.ilike(f"%{search}%"))
    return [DatasetResponse.model_validate(d) for d in q.order_by(Dataset.created_at.desc()).offset(skip).limit(limit).all()]


@router.get("/{dataset_id}", response_model=DatasetResponse)
def get_dataset(dataset_id: int, request: Request, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.owner_id == user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    return DatasetResponse.model_validate(dataset)


@router.delete("/{dataset_id}", status_code=204)
def delete_dataset(dataset_id: int, request: Request, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.owner_id == user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    db.delete(dataset)
    db.commit()


@router.get("/{dataset_id}/insights")
def get_dataset_insights(dataset_id: int, request: Request, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.owner_id == user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    insights = generate_dataset_insights(dataset.stats_summary or {}, dataset.column_info or {})
    return {"dataset_id": dataset_id, "insights": insights}
