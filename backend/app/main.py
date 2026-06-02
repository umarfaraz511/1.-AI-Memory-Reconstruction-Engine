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
