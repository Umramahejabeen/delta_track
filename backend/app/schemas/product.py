"""Delta Track - Product Schemas"""

from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional, List


class ProductCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=500)
    url: str = Field(..., min_length=10)
    target_price: float = Field(..., gt=0)
    css_selector: Optional[str] = None
    scraper_type: str = "auto"
    platform: Optional[str] = None
    currency: str = "INR"
    alert_enabled: bool = True


class ProductUpdate(BaseModel):
    name: Optional[str] = None
    target_price: Optional[float] = Field(None, gt=0)
    css_selector: Optional[str] = None
    scraper_type: Optional[str] = None
    alert_enabled: Optional[bool] = None
    status: Optional[str] = None


class ProductResponse(BaseModel):
    id: int
    name: str
    url: str
    platform: Optional[str]
    current_price: Optional[float]
    target_price: float
    initial_price: Optional[float]
    lowest_price: Optional[float]
    highest_price: Optional[float]
    currency: str
    scraper_type: str
    status: str
    last_checked: Optional[datetime]
    last_error: Optional[str]
    image_url: Optional[str]
    alert_enabled: bool
    alert_sent: bool
    check_count: int
    price_delta: Optional[float] = None
    price_delta_percentage: Optional[float] = None
    is_target_met: bool = False
    created_at: datetime
    updated_at: Optional[datetime]

    class Config:
        from_attributes = True


class ProductListResponse(BaseModel):
    products: List[ProductResponse]
    total: int
    page: int
    per_page: int


class PriceHistoryResponse(BaseModel):
    id: int
    price: float
    previous_price: Optional[float]
    price_change: Optional[float]
    price_change_pct: Optional[float]
    was_available: bool
    source: Optional[str]
    checked_at: datetime

    class Config:
        from_attributes = True


class PriceHistoryListResponse(BaseModel):
    product_id: int
    product_name: str
    history: List[PriceHistoryResponse]
    total_records: int


class DashboardStats(BaseModel):
    total_products: int
    active_products: int
    alerts_triggered: int
    targets_met: int
    avg_price_delta: Optional[float]
    total_savings: Optional[float]
    last_scan_time: Optional[datetime]


class ScrapeResult(BaseModel):
    product_id: int
    success: bool
    price: Optional[float]
    error: Optional[str]
    scraper_used: str
