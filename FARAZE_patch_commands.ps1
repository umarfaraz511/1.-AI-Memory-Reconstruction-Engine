# ============================================================
# FARAZE - Data Reconstruction Engine
# PowerShell Patch Script
# Run each block from: D:\Umar 50 project\Project 1\amre\
# ============================================================


# ── FILE 1 ──────────────────────────────────────────────────
# PATH: D:\Umar 50 project\Project 1\amre\backend\app\main.py
# ────────────────────────────────────────────────────────────
Set-Content -Path "backend\app\main.py" -Encoding UTF8 -Value @'
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
from loguru import logger
from app.core.config import settings
from app.db.database import engine, Base
from app.api.v1.endpoints import auth, datasets, jobs, analytics, ai_chat
import time


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting FARAZE - Data Reconstruction Engine...")
    Base.metadata.create_all(bind=engine)
    logger.info("Database tables created/verified.")
    yield
    logger.info("Shutting down...")


app = FastAPI(
    title="FARAZE - Data Reconstruction Engine",
    version="1.0.0",
    description="AI-powered missing data reconstruction platform by Umar Faraz",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
    redirect_slashes=False,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    start = time.time()
    response = await call_next(request)
    duration = round(time.time() - start, 3)
    logger.info(f"{request.method} {request.url.path} -> {response.status_code} ({duration}s)")
    return response


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    return response


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled error: {exc}")
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


app.include_router(auth.router, prefix="/api/v1")
app.include_router(datasets.router, prefix="/api/v1")
app.include_router(jobs.router, prefix="/api/v1")
app.include_router(analytics.router, prefix="/api/v1")
app.include_router(ai_chat.router, prefix="/api/v1")


@app.get("/api/health")
def health_check():
    return {"status": "healthy", "service": "FARAZE", "version": "1.0.0"}


@app.get("/")
def root():
    return {"message": "FARAZE - Data Reconstruction Engine API", "docs": "/api/docs"}
'@
Write-Host "FILE 1 DONE: backend\app\main.py" -ForegroundColor Green


# ── FILE 2 ──────────────────────────────────────────────────
# PATH: D:\Umar 50 project\Project 1\amre\backend\app\api\v1\endpoints\datasets.py
# ────────────────────────────────────────────────────────────
Set-Content -Path "backend\app\api\v1\endpoints\datasets.py" -Encoding UTF8 -Value @'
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
'@
Write-Host "FILE 2 DONE: backend\app\api\v1\endpoints\datasets.py" -ForegroundColor Green


# ── FILE 3 ──────────────────────────────────────────────────
# PATH: D:\Umar 50 project\Project 1\amre\backend\app\api\v1\endpoints\jobs.py
# ────────────────────────────────────────────────────────────
Set-Content -Path "backend\app\api\v1\endpoints\jobs.py" -Encoding UTF8 -Value @'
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
'@
Write-Host "FILE 3 DONE: backend\app\api\v1\endpoints\jobs.py" -ForegroundColor Green


# ── FILE 4 ──────────────────────────────────────────────────
# PATH: D:\Umar 50 project\Project 1\amre\backend\app\api\v1\endpoints\analytics.py
# ────────────────────────────────────────────────────────────
Set-Content -Path "backend\app\api\v1\endpoints\analytics.py" -Encoding UTF8 -Value @'
from fastapi import APIRouter, Depends, Request, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from app.db.database import get_db
from app.models.models import Dataset, ReconstructionJob, JobStatus, AuditLog
from app.schemas.schemas import DashboardStats
from app.api.v1.endpoints.auth import get_current_user

router = APIRouter(prefix="/analytics", tags=["Analytics"])


def _get_auth_user(request: Request, db: Session):
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing token")
    return get_current_user(auth.split(" ")[1], db)


@router.get("/dashboard", response_model=DashboardStats)
def get_dashboard_stats(request: Request, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    week_ago = datetime.utcnow() - timedelta(days=7)

    total_datasets = db.query(Dataset).filter(Dataset.owner_id == user.id).count()
    total_jobs = db.query(ReconstructionJob).filter(ReconstructionJob.owner_id == user.id).count()
    completed_jobs = db.query(ReconstructionJob).filter(ReconstructionJob.owner_id == user.id, ReconstructionJob.status == JobStatus.COMPLETED).count()
    failed_jobs = db.query(ReconstructionJob).filter(ReconstructionJob.owner_id == user.id, ReconstructionJob.status == JobStatus.FAILED).count()
    datasets_this_week = db.query(Dataset).filter(Dataset.owner_id == user.id, Dataset.created_at >= week_ago).count()
    jobs_this_week = db.query(ReconstructionJob).filter(ReconstructionJob.owner_id == user.id, ReconstructionJob.created_at >= week_ago).count()

    completed = db.query(ReconstructionJob).filter(ReconstructionJob.owner_id == user.id, ReconstructionJob.status == JobStatus.COMPLETED).all()
    total_cells = sum((j.result_summary or {}).get("cells_reconstructed", 0) for j in completed)
    quality_scores = [(j.result_summary or {}).get("avg_quality_score", 0) for j in completed if (j.result_summary or {}).get("avg_quality_score", 0) > 0]
    avg_accuracy = round(sum(quality_scores) / len(quality_scores), 2) if quality_scores else 0.0

    return DashboardStats(total_datasets=total_datasets, total_jobs=total_jobs, completed_jobs=completed_jobs,
        failed_jobs=failed_jobs, total_cells_reconstructed=total_cells, avg_accuracy=avg_accuracy,
        datasets_this_week=datasets_this_week, jobs_this_week=jobs_this_week)


@router.get("/jobs/trend")
def get_jobs_trend(request: Request, days: int = 14, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    result = []
    for i in range(days - 1, -1, -1):
        day = datetime.utcnow() - timedelta(days=i)
        day_start = day.replace(hour=0, minute=0, second=0, microsecond=0)
        day_end = day.replace(hour=23, minute=59, second=59)
        count = db.query(ReconstructionJob).filter(ReconstructionJob.owner_id == user.id,
            ReconstructionJob.created_at >= day_start, ReconstructionJob.created_at <= day_end).count()
        result.append({"date": day.strftime("%b %d"), "jobs": count})
    return result


@router.get("/methods/distribution")
def get_method_distribution(request: Request, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    jobs = db.query(ReconstructionJob).filter(ReconstructionJob.owner_id == user.id, ReconstructionJob.status == JobStatus.COMPLETED).all()
    dist = {}
    for job in jobs:
        dist[job.method] = dist.get(job.method, 0) + 1
    return [{"method": k, "count": v} for k, v in dist.items()]


@router.get("/quality/trend")
def get_quality_trend(request: Request, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    jobs = db.query(ReconstructionJob).filter(ReconstructionJob.owner_id == user.id, ReconstructionJob.status == JobStatus.COMPLETED).order_by(ReconstructionJob.created_at).limit(20).all()
    return [{"job": j.name[:20], "quality": (j.result_summary or {}).get("avg_quality_score", 0),
             "method": j.method, "date": j.completed_at.strftime("%b %d") if j.completed_at else ""} for j in jobs]


@router.get("/audit-log")
def get_audit_log(request: Request, skip: int = 0, limit: int = 50, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    logs = db.query(AuditLog).filter(AuditLog.user_id == user.id).order_by(AuditLog.created_at.desc()).offset(skip).limit(limit).all()
    return [{"id": l.id, "action": l.action, "resource_type": l.resource_type,
             "resource_id": l.resource_id, "created_at": l.created_at.isoformat()} for l in logs]
'@
Write-Host "FILE 4 DONE: backend\app\api\v1\endpoints\analytics.py" -ForegroundColor Green


# ── FILE 5 ──────────────────────────────────────────────────
# PATH: D:\Umar 50 project\Project 1\amre\frontend\src\utils\api.ts
# ────────────────────────────────────────────────────────────
Set-Content -Path "frontend\src\utils\api.ts" -Encoding UTF8 -Value @'
import axios from "axios"
import { useAuthStore } from "../store/authStore"

const api = axios.create({
  baseURL: "/api/v1",
  headers: { "Content-Type": "application/json" },
  maxRedirects: 0,
})

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().access_token
  if (token) config.headers.Authorization = `Bearer ${token}`

  if (
    config.url &&
    !config.url.includes("?") &&
    !config.url.match(/\/\d+$/) &&
    !config.url.endsWith("/") &&
    !config.url.includes("/export/") &&
    !config.url.includes("/insights") &&
    !config.url.includes("/methods") &&
    !config.url.includes("/ask") &&
    !config.url.includes("/suggest")
  ) {
    config.url = config.url + "/"
  }

  return config
})

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      const { refresh_token, setTokens, logout } = useAuthStore.getState()
      if (refresh_token) {
        try {
          const res = await axios.post("/api/v1/auth/refresh", { refresh_token })
          setTokens(res.data.access_token, res.data.refresh_token)
          original.headers.Authorization = `Bearer ${res.data.access_token}`
          return api(original)
        } catch {
          logout()
          window.location.href = "/login"
        }
      } else {
        logout()
        window.location.href = "/login"
      }
    }
    return Promise.reject(error)
  }
)

export default api
'@
Write-Host "FILE 5 DONE: frontend\src\utils\api.ts" -ForegroundColor Green


# ── FILE 6 ──────────────────────────────────────────────────
# PATH: D:\Umar 50 project\Project 1\amre\backend\app\core\config.py
# ────────────────────────────────────────────────────────────
Set-Content -Path "backend\app\core\config.py" -Encoding UTF8 -Value @'
from pydantic_settings import BaseSettings
from typing import List
import json


class Settings(BaseSettings):
    APP_NAME: str = "FARAZE - Data Reconstruction Engine"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False

    SECRET_KEY: str = "dev-secret-key-change-in-production-32chars!!"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    DATABASE_URL: str = "sqlite:///./faraze.db"
    REDIS_URL: str = "redis://localhost:6379/0"

    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "llama-3.3-70b-versatile"

    ALLOWED_ORIGINS: str = '["http://localhost:5173","http://localhost:3000"]'

    @property
    def cors_origins(self) -> List[str]:
        try:
            return json.loads(self.ALLOWED_ORIGINS)
        except Exception:
            return ["http://localhost:5173", "http://localhost:3000"]

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
'@
Write-Host "FILE 6 DONE: backend\app\core\config.py" -ForegroundColor Green


# ── DONE ─────────────────────────────────────────────────────
Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  All 6 files patched successfully!" -ForegroundColor Cyan
Write-Host "  Project renamed to FARAZE" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Now restart the backend:" -ForegroundColor Yellow
Write-Host "  cd backend" -ForegroundColor White
Write-Host "  uvicorn app.main:app --reload" -ForegroundColor White
Write-Host ""
Write-Host "Hard refresh browser: Ctrl+Shift+R" -ForegroundColor Yellow