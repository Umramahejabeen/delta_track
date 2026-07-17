"""
Delta Track - Product Model
Defines the Product table for tracking items across e-commerce platforms.
"""

from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.database import Base
import enum


class ScraperType(str, enum.Enum):
    BEAUTIFULSOUP = "beautifulsoup"
    PLAYWRIGHT = "playwright"
    AUTO = "auto"


class ProductStatus(str, enum.Enum):
    ACTIVE = "active"
    PAUSED = "paused"
    ERROR = "error"
    PRICE_MET = "price_met"


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    name = Column(String(500), nullable=False)
    url = Column(Text, nullable=False)
    platform = Column(String(100), nullable=True)
    current_price = Column(Float, nullable=True)
    target_price = Column(Float, nullable=False)
    initial_price = Column(Float, nullable=True)
    lowest_price = Column(Float, nullable=True)
    highest_price = Column(Float, nullable=True)
    currency = Column(String(10), default="INR")
    css_selector = Column(String(500), nullable=True)
    scraper_type = Column(String(20), default=ScraperType.AUTO.value)
    status = Column(String(20), default=ProductStatus.ACTIVE.value)
    last_checked = Column(DateTime, nullable=True)
    last_error = Column(Text, nullable=True)
    image_url = Column(Text, nullable=True)
    alert_enabled = Column(Boolean, default=True)
    alert_sent = Column(Boolean, default=False)
    check_count = Column(Integer, default=0)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    owner = relationship("User", back_populates="products")
    price_history = relationship("PriceHistory", back_populates="product", cascade="all, delete-orphan", order_by="PriceHistory.checked_at.desc()")

    @property
    def price_delta(self):
        if self.current_price is not None and self.target_price is not None:
            return self.current_price - self.target_price
        return None

    @property
    def price_delta_percentage(self):
        if self.current_price and self.target_price:
            return ((self.current_price - self.target_price) / self.target_price) * 100
        return None

    @property
    def is_target_met(self):
        if self.current_price is not None and self.target_price is not None:
            return self.current_price <= self.target_price
        return False

    def __repr__(self):
        return f"<Product(id={self.id}, name='{self.name[:30]}')>"
