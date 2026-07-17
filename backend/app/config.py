"""
Delta Track - Application Configuration
Manages all environment variables and application settings using Pydantic Settings.
"""

from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    # Database
    DATABASE_URL: str = "sqlite+aiosqlite:///./delta_track.db"

    # JWT Authentication
    SECRET_KEY: str = "delta-track-dev-secret-key-2024"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours

    # Email SMTP Configuration
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    FROM_EMAIL: str = ""

    # Scraper Configuration
    SCRAPE_INTERVAL_HOURS: int = 24
    REQUEST_DELAY_MIN: int = 2
    REQUEST_DELAY_MAX: int = 5

    # Application
    APP_NAME: str = "Delta Track"
    DEBUG: bool = True
    FRONTEND_URL: str = "http://localhost:5500"

    class Config:
        env_file = ".env"
        case_sensitive = True


@lru_cache()
def get_settings() -> Settings:
    """Returns cached application settings singleton."""
    return Settings()
