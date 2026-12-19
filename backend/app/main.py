from app.routers import speaking_router
from app.routers import story_router
from contextlib import asynccontextmanager
import asyncio
import logging
from time import perf_counter

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import UPLOAD_DIR, settings
from app.db.mongodb import connect_to_mongo, close_mongo_connection, is_auth_error
from app.routers import (
    auth_router,
    vocabulary_router,
    learning_router,
    lesson_router,
    progress_router,
    domain_router,
    admin_router,
    chat_router,
    assessment_router,
)

logger = logging.getLogger("uvicorn.error")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("MongoDB target: %s", settings.mongo_target)
    for attempt in range(10):
        try:
            await connect_to_mongo()
            logger.info("MongoDB connected -> %s", settings.mongo_target)
            from app.services.domain_service import ensure_domains

            await ensure_domains()
            break
        except Exception as e:
            if is_auth_error(e):
                logger.error("MongoDB xac thuc that bai: %s", e)
                logger.error(
                    "Kiem tra MONGO_URI trong backend/.env: user/mat khau sai, "
                    "hoac user chua co role tren database '%s'.",
                    settings.MONGO_DB_NAME,
                )
                logger.error(
                    "Chay 'python scripts/check_mongo.py' de chan doan day du."
                )
                raise
            if attempt == 9:
                raise
            logger.warning(
                f"MongoDB connection failed ({e}), retrying in 3s... [{attempt+1}/10]"
            )
            await asyncio.sleep(3)
    yield
    from app.services.ai_service import close_http_client

    await close_http_client()
    await close_mongo_connection()


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def log_slow_requests(request: Request, call_next):
    started = perf_counter()
    response = await call_next(request)
    elapsed_ms = (perf_counter() - started) * 1000
    if elapsed_ms >= 300:
        logger.warning(
            "Slow request: %s %s -> %s in %.1fms",
            request.method,
            request.url.path,
            response.status_code,
            elapsed_ms,
        )
    return response

uploads_dir = UPLOAD_DIR
uploads_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=uploads_dir), name="uploads")

app.include_router(speaking_router.router)
app.include_router(story_router.router)
app.include_router(auth_router.router)
app.include_router(vocabulary_router.router)
app.include_router(vocabulary_router.alias_router)
app.include_router(domain_router.router)
app.include_router(learning_router.router)
app.include_router(lesson_router.router)
app.include_router(progress_router.router)
app.include_router(admin_router.router)
app.include_router(chat_router.router)
app.include_router(assessment_router.router)


@app.get("/", tags=["health"])
async def root():
    return {
        "status": "running",
        "message": "SmartVocab AI Backend is running successfully"
    }


@app.get("/health", tags=["health"])
async def health():
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "database": settings.MONGO_DB_NAME,
        "mongo": settings.mongo_target,
    }
