from pydantic import BaseModel, EmailStr, Field, validator
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum


class UserRole(str, Enum):
    ADMIN = "admin"
    ANALYST = "analyst"
    VIEWER = "viewer"


class JobStatus(str, Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


# Auth Schemas
class UserCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=100)
    password: str = Field(min_length=8)
    role: UserRole = UserRole.ANALYST

    @validator("password")
    def password_strength(cls, v):
        if not any(c.isupper() for c in v):
            raise ValueError("Password must contain at least one uppercase letter")
        if not any(c.isdigit() for c in v):
            raise ValueError("Password must contain at least one digit")
        return v


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    is_active: bool
    avatar_url: Optional[str]
    created_at: datetime
    last_login: Optional[datetime]

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserResponse


class TokenRefresh(BaseModel):
    refresh_token: str


# Dataset Schemas
class DatasetCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    description: Optional[str] = None


class DatasetResponse(BaseModel):
    id: int
    name: str
    description: Optional[str]
    file_name: str
    file_size: int
    row_count: int
    column_count: int
    missing_count: int
    missing_percentage: float
    column_info: Optional[Dict[str, Any]]
    stats_summary: Optional[Dict[str, Any]]
    owner_id: int
    created_at: datetime

    class Config:
        from_attributes = True


# Job Schemas
class JobCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    method: str
    config: Optional[Dict[str, Any]] = {}
    dataset_id: int


class JobResponse(BaseModel):
    id: int
    name: str
    status: str
    method: str
    config: Optional[Dict[str, Any]]
    result_summary: Optional[Dict[str, Any]]
    metrics: Optional[Dict[str, Any]]
    ai_insights: Optional[str]
    error_message: Optional[str]
    progress: int
    duration_seconds: Optional[float]
    dataset_id: int
    owner_id: int
    created_at: datetime
    completed_at: Optional[datetime]

    class Config:
        from_attributes = True


# Analytics
class DashboardStats(BaseModel):
    total_datasets: int
    total_jobs: int
    completed_jobs: int
    failed_jobs: int
    total_cells_reconstructed: int
    avg_accuracy: float
    datasets_this_week: int
    jobs_this_week: int


class ReconstructionMethod(BaseModel):
    id: str
    name: str
    description: str
    category: str
    supports_numerical: bool
    supports_categorical: bool
    estimated_time: str
    accuracy_range: str


class AIInsightRequest(BaseModel):
    dataset_id: int
    job_id: Optional[int] = None
    question: Optional[str] = None
