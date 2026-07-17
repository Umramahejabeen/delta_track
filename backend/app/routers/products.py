"""Delta Track - Products Router"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc
from typing import Optional
from datetime import datetime, timezone
from app.database import get_db
from app.models.user import User
from app.models.product import Product, ProductStatus
from app.models.price_history import PriceHistory
from app.schemas.product import ProductCreate, ProductUpdate, ProductResponse, ProductListResponse, PriceHistoryResponse, PriceHistoryListResponse, ScrapeResult
from app.services.auth import get_current_user
from app.services.scraper import scraper_engine
from app.utils.helpers import detect_platform, get_default_css_selector

router = APIRouter(prefix="/api/products", tags=["Products"])


def _product_to_response(product):
    return ProductResponse(id=product.id, name=product.name, url=product.url, platform=product.platform, current_price=product.current_price, target_price=product.target_price, initial_price=product.initial_price, lowest_price=product.lowest_price, highest_price=product.highest_price, currency=product.currency, scraper_type=product.scraper_type, status=product.status, last_checked=product.last_checked, last_error=product.last_error, image_url=product.image_url, alert_enabled=product.alert_enabled, alert_sent=product.alert_sent, check_count=product.check_count, price_delta=product.price_delta, price_delta_percentage=product.price_delta_percentage, is_target_met=product.is_target_met, created_at=product.created_at, updated_at=product.updated_at)


@router.post("/", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
async def add_product(product_data: ProductCreate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    platform = product_data.platform or detect_platform(product_data.url)
    db_product = Product(user_id=current_user.id, name=product_data.name, url=product_data.url, platform=platform, target_price=product_data.target_price, css_selector=product_data.css_selector or get_default_css_selector(platform), scraper_type=product_data.scraper_type, currency=product_data.currency, alert_enabled=product_data.alert_enabled, status=ProductStatus.ACTIVE.value)
    db.add(db_product)
    await db.flush()
    await db.refresh(db_product)

    try:
        price, scraper_used, error = await scraper_engine.scrape_price(url=db_product.url, css_selector=db_product.css_selector, scraper_type=db_product.scraper_type, platform=platform)
        if price:
            db_product.current_price = price
            db_product.initial_price = price
            db_product.lowest_price = price
            db_product.highest_price = price
            db_product.last_checked = datetime.now(timezone.utc)
            db_product.check_count = 1
            history = PriceHistory(product_id=db_product.id, price=price, currency=db_product.currency, source=scraper_used, checked_at=datetime.now(timezone.utc))
            db.add(history)
        else:
            db_product.last_error = error
        image_url = await scraper_engine.scrape_product_image(db_product.url, platform)
        if image_url:
            db_product.image_url = image_url
    except Exception as e:
        db_product.last_error = f"Initial scrape failed: {str(e)}"

    await db.flush()
    await db.refresh(db_product)
    return _product_to_response(db_product)


@router.get("/", response_model=ProductListResponse)
async def list_products(page: int = Query(1, ge=1), per_page: int = Query(20, ge=1, le=100), status_filter: Optional[str] = None, search: Optional[str] = None, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    query = select(Product).where(Product.user_id == current_user.id)
    count_query = select(func.count(Product.id)).where(Product.user_id == current_user.id)
    if status_filter:
        query = query.where(Product.status == status_filter)
        count_query = count_query.where(Product.status == status_filter)
    if search:
        query = query.where(Product.name.ilike(f"%{search}%"))
        count_query = count_query.where(Product.name.ilike(f"%{search}%"))
    total_result = await db.execute(count_query)
    total = total_result.scalar() or 0
    offset = (page - 1) * per_page
    result = await db.execute(query.order_by(desc(Product.created_at)).offset(offset).limit(per_page))
    products = result.scalars().all()
    return ProductListResponse(products=[_product_to_response(p) for p in products], total=total, page=page, per_page=per_page)


@router.get("/{product_id}", response_model=ProductResponse)
async def get_product(product_id: int, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Product).where(Product.id == product_id, Product.user_id == current_user.id))
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return _product_to_response(product)


@router.put("/{product_id}", response_model=ProductResponse)
async def update_product(product_id: int, update_data: ProductUpdate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Product).where(Product.id == product_id, Product.user_id == current_user.id))
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    if update_data.name is not None:
        product.name = update_data.name
    if update_data.target_price is not None:
        product.target_price = update_data.target_price
        product.alert_sent = False
    if update_data.css_selector is not None:
        product.css_selector = update_data.css_selector
    if update_data.scraper_type is not None:
        product.scraper_type = update_data.scraper_type
    if update_data.alert_enabled is not None:
        product.alert_enabled = update_data.alert_enabled
    if update_data.status is not None:
        product.status = update_data.status
    await db.flush()
    await db.refresh(product)
    return _product_to_response(product)


@router.delete("/{product_id}")
async def delete_product(product_id: int, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Product).where(Product.id == product_id, Product.user_id == current_user.id))
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    await db.delete(product)
    return {"message": "Product deleted successfully"}


@router.get("/{product_id}/history", response_model=PriceHistoryListResponse)
async def get_price_history(product_id: int, limit: int = Query(100, ge=1, le=1000), current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    product_result = await db.execute(select(Product).where(Product.id == product_id, Product.user_id == current_user.id))
    product = product_result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    result = await db.execute(select(PriceHistory).where(PriceHistory.product_id == product_id).order_by(PriceHistory.checked_at.asc()).limit(limit))
    history = result.scalars().all()
    return PriceHistoryListResponse(product_id=product_id, product_name=product.name, history=[PriceHistoryResponse(id=h.id, price=h.price, previous_price=h.previous_price, price_change=h.price_change, price_change_pct=h.price_change_pct, was_available=h.was_available, source=h.source, checked_at=h.checked_at) for h in history], total_records=len(history))


@router.post("/{product_id}/scrape", response_model=ScrapeResult)
async def scrape_product(product_id: int, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Product).where(Product.id == product_id, Product.user_id == current_user.id))
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    price, scraper_used, error = await scraper_engine.scrape_price(url=product.url, css_selector=product.css_selector, scraper_type=product.scraper_type, platform=product.platform)
    if price:
        previous_price = product.current_price
        price_change = (price - previous_price) if previous_price else None
        price_change_pct = ((price - previous_price) / previous_price * 100) if previous_price and previous_price > 0 else None
        history = PriceHistory(product_id=product.id, price=price, previous_price=previous_price, price_change=price_change, price_change_pct=price_change_pct, currency=product.currency, source=scraper_used, checked_at=datetime.now(timezone.utc))
        db.add(history)
        product.current_price = price
        product.last_checked = datetime.now(timezone.utc)
        product.check_count += 1
        product.last_error = None
        if product.lowest_price is None or price < product.lowest_price:
            product.lowest_price = price
        if product.highest_price is None or price > product.highest_price:
            product.highest_price = price
    else:
        product.last_error = error
    await db.flush()
    return ScrapeResult(product_id=product_id, success=price is not None, price=price, error=error, scraper_used=scraper_used)
