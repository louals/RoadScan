"""FastAPI application setup and explicit-origin browser policy for RoadScan."""

import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Use shared database engine
from database import engine

def test_db_connection():
    """Report database connectivity at startup without taking down the docs app."""
    try:
        with engine.connect() as conn:
            result = conn.execute(text("SELECT version();")).fetchone()
            print("\n--------------------------------------------------")
            print("SUCCESS : Connected successfully !")
            print(f"PostgreSQL Version : {result[0]}")
            print("--------------------------------------------------\n")
    except Exception as error:
        print("\n--------------------------------------------------")
        print("Connection error :")
        print(error)
        print("--------------------------------------------------\n")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Run one non-blocking database check when the API process starts."""
    test_db_connection()
    yield


# Keep the startup check in the app lifespan so FastAPI can shut down cleanly.
app = FastAPI(
    title="RoadScan Vision API",
    description="Backend service for YOLO-driven road defect detection with Supabase persistence.",
    version="1.0.0",
    lifespan=lifespan,
)

# Allow the separately hosted browser app to call the API.
raw_origins = os.getenv("FRONTEND_ORIGINS", "")
frontend_origins = [
    origin.strip().rstrip("/")
    for origin in raw_origins.split(",")
    if origin.strip()
]
if not frontend_origins:
    frontend_origins = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
    ]
if "*" in frontend_origins or any("*" in origin for origin in frontend_origins):
    raise ValueError("FRONTEND_ORIGINS must contain explicit origins; wildcard origins are not allowed.")

app.add_middleware(
    CORSMiddleware,
    allow_origins=frontend_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

# --- Root Endpoint ---
@app.get("/")
def read_root():
    """Expose a small health response for hosting checks and local smoke tests."""
    return {
        "status": "RoadScan API is running and connected!",
        "docs_url": "/docs"
    }


# --- Mount Business Logic Routers ---
from routers import auth, predict, reports, users

app.include_router(predict.router)
app.include_router(reports.router)
app.include_router(auth.router)
app.include_router(users.router)
