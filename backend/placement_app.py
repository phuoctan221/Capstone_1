from contextlib import asynccontextmanager

from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv


load_dotenv()


# Kết nối MongoDB
from app.db.mongodb import (
    connect_to_mongo,
    close_mongo_connection,
    get_database
)


# Sử dụng xác thực có sẵn của nhóm
from app.services.auth_service import (
    get_current_user,
    require_admin
)


# Import Placement Router
from app.routers.placement_router import (
    create_placement_router
)


# Lấy ID của người dùng hiện tại
async def get_current_user_id(
    user: dict = Depends(get_current_user)
) -> str:

    return str(user["id"])


# Quản lý kết nối MongoDB
@asynccontextmanager
async def lifespan(app: FastAPI):

    await connect_to_mongo()

    try:
        print("Placement Test: MongoDB connected")
        yield

    finally:
        await close_mongo_connection()


# Khởi tạo ứng dụng FastAPI
app = FastAPI(
    title="SmartVOCAB AI Placement Test",
    description="English Vocabulary Placement Test API",
    version="1.0.0",
    lifespan=lifespan
)


# Cấu hình CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:8080"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# Đăng ký Placement Router
app.include_router(
    create_placement_router(
        get_db=get_database,
        get_current_user_id=get_current_user_id,
        require_admin=require_admin
    )
)


# Kiểm tra trạng thái ứng dụng
@app.get("/")
async def root():

    return {
        "message": "SmartVOCAB AI Placement Test API",
        "status": "running"
    }


# Kiểm tra Backend
@app.get("/health")
async def health_check():

    return {
        "status": "healthy"
    }


# Kiểm tra kết nối MongoDB
@app.get("/database/health")
async def database_health():

    db = get_database()

    await db.command("ping")

    return {
        "status": "connected",
        "database": db.name
    }