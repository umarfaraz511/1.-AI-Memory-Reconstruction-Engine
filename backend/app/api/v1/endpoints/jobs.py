from fastapi import APIRouter, Depends, HTTPException, Request, BackgroundTasks
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from typing import List, Optional
import pandas as pd
import io
from datetime import datetime
from app.db.database import get_db
from app.models.models import Dataset, ReconstructionJob, JobStatus, AuditLog
from app.schemas.schemas import JobCreate, JobResponse
from app.services.reconstruction_service import reconstruct_data, RECONSTRUCTION_METHODS
from app.services.ai_service import generate_reconstruction_insights
from app.services.export_service import export_to_csv, export_to_excel, export_to_pdf
from app.api.v1.endpoints.auth import get_current_user

router = APIRouter(prefix="/jobs", tags=["Reconstruction Jobs"])

_dataset_store: dict = {}


def store_dataset_in_memory(dataset_id: int, df: pd.DataFrame):
    buf = io.BytesIO()
    df.to_parquet(buf, index=False)
    _dataset_store[dataset_id] = buf.getvalue()


def _get_auth_user(request: Request, db: Session):
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing token")
    return get_current_user(auth.split(" ")[1], db)


def _run_reconstruction(job_id: int, db_url: str):
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    engine = create_engine(db_url, connect_args={"check_same_thread": False} if "sqlite" in db_url else {})
    SessionLocal = sessionmaker(bind=engine)
    db = SessionLocal()

    try:
        job = db.query(ReconstructionJob).filter(ReconstructionJob.id == job_id).first()
        if not job:
            return

        job.status = JobStatus.PROCESSING
        job.progress = 10
        db.commit()

        dataset = db.query(Dataset).filter(Dataset.id == job.dataset_id).first()
        if not dataset:
            job.status = JobStatus.FAILED
            job.error_message = "Dataset not found"
            db.commit()
            return

        df_bytes = _dataset_store.get(dataset.id)
        if df_bytes is None:
            job.status = JobStatus.FAILED
            job.error_message = "Dataset not in memory. Please re-upload the dataset and try again."
            db.commit()
            return

        df = pd.read_parquet(io.BytesIO(df_bytes))
        job.progress = 30
        db.commit()

        df_result, metrics = reconstruct_data(df, job.method, job.config or {})
        job.progress = 80
        db.commit()

        insights = generate_reconstruction_insights(metrics, job.method)

        result_buf = io.BytesIO()
        df_result.to_parquet(result_buf, index=False)
        _dataset_store[f"result_{job.id}"] = result_buf.getvalue()

        job.status = JobStatus.COMPLETED
        job.progress = 100
        job.metrics = metrics
        job.ai_insights = insights
        job.result_summary = {
            "cells_reconstructed": metrics["cells_reconstructed"],
            "avg_quality_score": metrics["avg_quality_score"],
            "reconstruction_rate": metrics["reconstruction_rate"],
        }
        job.completed_at = datetime.utcnow()
        job.duration_seconds = metrics["duration_seconds"]
        db.commit()

    except Exception as e:
        job = db.query(ReconstructionJob).filter(ReconstructionJob.id == job_id).first()
        if job:
            job.status = JobStatus.FAILED
            job.error_message = str(e)
            db.commit()
    finally:
        db.close()


@router.get("/methods")
def get_methods():
    return {"methods": RECONSTRUCTION_METHODS}


@router.post("", response_model=JobResponse, status_code=201)
@router.post("/", response_model=JobResponse, status_code=201)
async def create_job(
    job_data: JobCreate,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    user = _get_auth_user(request, db)
    dataset = db.query(Dataset).filter(Dataset.id == job_data.dataset_id, Dataset.owner_id == user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")

    valid_methods = [m["id"] for m in RECONSTRUCTION_METHODS]
    if job_data.method not in valid_methods:
        raise HTTPException(status_code=400, detail=f"Invalid method. Choose from: {valid_methods}")

    job = ReconstructionJob(
        name=job_data.name,
        method=job_data.method,
        config=job_data.config,
        dataset_id=job_data.dataset_id,
        owner_id=user.id,
        status=JobStatus.PENDING,
        progress=0,
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    db.add(AuditLog(user_id=user.id, action="create_job", resource_type="job", resource_id=job.id))
    db.commit()

    from app.core.config import settings
    background_tasks.add_task(_run_reconstruction, job.id, settings.DATABASE_URL)

    return JobResponse.model_validate(job)


@router.get("", response_model=List[JobResponse])
@router.get("/", response_model=List[JobResponse])
def list_jobs(
    request: Request,
    skip: int = 0,
    limit: int = 50,
    status: Optional[str] = None,
    dataset_id: Optional[int] = None,
    db: Session = Depends(get_db),
):
    user = _get_auth_user(request, db)
    q = db.query(ReconstructionJob).filter(ReconstructionJob.owner_id == user.id)
    if status:
        q = q.filter(ReconstructionJob.status == status)
    if dataset_id:
        q = q.filter(ReconstructionJob.dataset_id == dataset_id)
    return [JobResponse.model_validate(j) for j in q.order_by(ReconstructionJob.created_at.desc()).offset(skip).limit(limit).all()]


@router.get("/{job_id}", response_model=JobResponse)
def get_job(job_id: int, request: Request, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    job = db.query(ReconstructionJob).filter(ReconstructionJob.id == job_id, ReconstructionJob.owner_id == user.id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return JobResponse.model_validate(job)


@router.delete("/{job_id}", status_code=204)
def delete_job(job_id: int, request: Request, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    job = db.query(ReconstructionJob).filter(ReconstructionJob.id == job_id, ReconstructionJob.owner_id == user.id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    db.delete(job)
    db.commit()


@router.get("/{job_id}/export/csv")
def export_job_csv(job_id: int, request: Request, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    job = db.query(ReconstructionJob).filter(ReconstructionJob.id == job_id, ReconstructionJob.owner_id == user.id).first()
    if not job or job.status != JobStatus.COMPLETED:
        raise HTTPException(status_code=404, detail="Completed job not found")
    result_bytes = _dataset_store.get(f"result_{job.id}")
    if not result_bytes:
        raise HTTPException(status_code=404, detail="Result not available. Re-run the job.")
    df = pd.read_parquet(io.BytesIO(result_bytes))
    return StreamingResponse(io.BytesIO(export_to_csv(df)), media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="faraze_reconstructed_{job_id}.csv"'})


@router.get("/{job_id}/export/excel")
def export_job_excel(job_id: int, request: Request, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    job = db.query(ReconstructionJob).filter(ReconstructionJob.id == job_id, ReconstructionJob.owner_id == user.id).first()
    if not job or job.status != JobStatus.COMPLETED:
        raise HTTPException(status_code=404, detail="Completed job not found")
    result_bytes = _dataset_store.get(f"result_{job.id}")
    if not result_bytes:
        raise HTTPException(status_code=404, detail="Result not available.")
    df = pd.read_parquet(io.BytesIO(result_bytes))
    return StreamingResponse(io.BytesIO(export_to_excel(df)),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="faraze_reconstructed_{job_id}.xlsx"'})


@router.get("/{job_id}/export/pdf")
def export_job_pdf(job_id: int, request: Request, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    job = db.query(ReconstructionJob).filter(ReconstructionJob.id == job_id, ReconstructionJob.owner_id == user.id).first()
    if not job or job.status != JobStatus.COMPLETED:
        raise HTTPException(status_code=404, detail="Completed job not found")
    dataset = db.query(Dataset).filter(Dataset.id == job.dataset_id).first()
    pdf_bytes = export_to_pdf(job_name=job.name, dataset_name=dataset.name if dataset else "Unknown",
        metrics=job.metrics or {}, ai_insights=job.ai_insights, method=job.method)
    return StreamingResponse(io.BytesIO(pdf_bytes), media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="faraze_report_{job_id}.pdf"'})
