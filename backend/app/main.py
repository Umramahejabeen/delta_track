"""
Delta Track - Main FastAPI Application
Advanced Price Monitoring Ecosystem
"""

import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import get_settings
from app.database import init_db
from app.routers import auth, products, dashboard
from app.services.scheduler import price_scheduler

logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(name)-30s | %(levelname)-7s | %(message)s", datefmt="%Y-%m-%d %H:%M:%S")
logger = logging.getLogger("delta_track")
settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("=" * 60)
    logger.info(f"  {settings.APP_NAME} v1.0.0 - Starting Up")
    logger.info("=" * 60)
    logger.info("Initializing database...")
    await init_db()
    logger.info("Database initialized.")
    logger.info("Starting scheduler...")
    await price_scheduler.start()
    logger.info(f"Server ready. API docs at /docs")
    logger.info("=" * 60)
    yield
    logger.info("Shutting down...")
    await price_scheduler.stop()
    logger.info("Delta Track shut down.")


app = FastAPI(title="Delta Track API", description="Advanced Price Monitoring Ecosystem", version="1.0.0", lifespan=lifespan, docs_url="/docs", redoc_url="/redoc")

app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

app.include_router(auth.router)
app.include_router(products.router)
app.include_router(dashboard.router)


@app.get("/", tags=["Health"])
async def root():
    return {"name": settings.APP_NAME, "version": "1.0.0", "status": "operational", "docs": "/docs"}


@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "healthy", "scheduler": price_scheduler.status, "database": "connected"}
