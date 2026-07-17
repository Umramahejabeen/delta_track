"""Delta Track - Dashboard Router"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.database import get_db
from app.models.user import User
from app.models.product import Product, ProductStatus
from app.models.price_history import PriceHistory
from app.schemas.product import DashboardStats
from app.services.auth import get_current_user
from app.services.scheduler import price_scheduler

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/stats", response_model=DashboardStats)
async def get_dashboard_stats(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    user_id = current_user.id
    total = (await db.execute(select(func.count(Product.id)).where(Product.user_id == user_id))).scalar() or 0
    active = (await db.execute(select(func.count(Product.id)).where(Product.user_id == user_id, Product.status == ProductStatus.ACTIVE.value))).scalar() or 0
    targets = (await db.execute(select(func.count(Product.id)).where(Product.user_id == user_id, Product.status == ProductStatus.PRICE_MET.value))).scalar() or 0
    alerts = (await db.execute(select(func.count(Product.id)).where(Product.user_id == user_id, Product.alert_sent == True))).scalar() or 0
    products_result = await db.execute(select(Product).where(Product.user_id == user_id, Product.current_price.isnot(None)))
    products = products_result.scalars().all()
    deltas = [p.price_delta for p in products if p.price_delta is not None]
    avg_delta = sum(deltas) / len(deltas) if deltas else None
    savings = sum((p.target_price - p.current_price) for p in products if p.is_target_met and p.current_price is not None)
    last_scan = (await db.execute(select(func.max(Product.last_checked)).where(Product.user_id == user_id))).scalar()
    return DashboardStats(total_products=total, active_products=active, alerts_triggered=alerts, targets_met=targets, avg_price_delta=round(avg_delta, 2) if avg_delta else None, total_savings=round(savings, 2) if savings else None, last_scan_time=last_scan)


@router.get("/scheduler/status")
async def get_scheduler_status(current_user: User = Depends(get_current_user)):
    return price_scheduler.status


@router.post("/scheduler/trigger")
async def trigger_manual_scan(current_user: User = Depends(get_current_user)):
    return {"message": "Manual scan triggered.", "scheduler_status": price_scheduler.status}


@router.get("/recent-activity")
async def get_recent_activity(limit: int = 10, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(PriceHistory, Product.name, Product.currency).join(Product, PriceHistory.product_id == Product.id).where(Product.user_id == current_user.id).order_by(PriceHistory.checked_at.desc()).limit(limit))
    entries = result.all()
    activity = []
    for history, product_name, currency in entries:
        activity.append({"id": history.id, "product_name": product_name, "price": history.price, "previous_price": history.previous_price, "price_change": history.price_change, "price_change_pct": round(history.price_change_pct, 2) if history.price_change_pct else None, "currency": currency, "source": history.source, "checked_at": history.checked_at.isoformat() if history.checked_at else None})
    return {"activity": activity, "total": len(activity)}
