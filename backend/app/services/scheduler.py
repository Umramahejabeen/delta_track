"""Delta Track - APScheduler Background Service"""

import logging
from datetime import datetime, timezone
from typing import Optional
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.config import get_settings
from app.database import AsyncSessionLocal
from app.models.product import Product, ProductStatus
from app.models.price_history import PriceHistory
from app.models.user import User
from app.services.scraper import scraper_engine
from app.services.alerts import alert_service

settings = get_settings()
logger = logging.getLogger("delta_track.scheduler")


class PriceCheckScheduler:
    def __init__(self):
        self.scheduler = AsyncIOScheduler()
        self._is_running = False
        self._last_run = None
        self._products_checked = 0
        self._alerts_sent = 0

    async def start(self):
        if self._is_running:
            return
        self.scheduler.add_job(self._run_price_checks, trigger=IntervalTrigger(hours=settings.SCRAPE_INTERVAL_HOURS), id="price_check_job", name="Periodic Price Check", replace_existing=True, max_instances=1)
        self.scheduler.start()
        self._is_running = True
        logger.info(f"Scheduler started. Interval: {settings.SCRAPE_INTERVAL_HOURS}h")

    async def stop(self):
        if self._is_running:
            self.scheduler.shutdown(wait=True)
            self._is_running = False
            logger.info("Scheduler stopped.")

    @property
    def status(self):
        return {"is_running": self._is_running, "last_run": self._last_run.isoformat() if self._last_run else None, "interval_hours": settings.SCRAPE_INTERVAL_HOURS, "products_checked": self._products_checked, "alerts_sent": self._alerts_sent}

    async def _run_price_checks(self):
        logger.info("Starting scheduled price check cycle...")
        self._products_checked = 0
        self._alerts_sent = 0
        async with AsyncSessionLocal() as db:
            try:
                result = await db.execute(select(Product).where(Product.status == ProductStatus.ACTIVE.value))
                products = result.scalars().all()
                logger.info(f"Found {len(products)} active products")
                for product in products:
                    await self._check_single_product(db, product)
                    self._products_checked += 1
                await db.commit()
            except Exception as e:
                logger.error(f"Error during price check: {str(e)}")
                await db.rollback()
        self._last_run = datetime.now(timezone.utc)

    async def _check_single_product(self, db, product):
        try:
            price, scraper_used, error = await scraper_engine.scrape_price(url=product.url, css_selector=product.css_selector, scraper_type=product.scraper_type, platform=product.platform)
            if price is not None:
                previous_price = product.current_price
                price_change = (price - previous_price) if previous_price else None
                price_change_pct = ((price - previous_price) / previous_price * 100) if previous_price and previous_price > 0 else None
                history = PriceHistory(product_id=product.id, price=price, previous_price=previous_price, price_change=price_change, price_change_pct=price_change_pct, currency=product.currency, source=scraper_used, checked_at=datetime.now(timezone.utc))
                db.add(history)
                product.current_price = price
                product.last_checked = datetime.now(timezone.utc)
                product.check_count += 1
                product.last_error = None
                if product.initial_price is None:
                    product.initial_price = price
                if product.lowest_price is None or price < product.lowest_price:
                    product.lowest_price = price
                if product.highest_price is None or price > product.highest_price:
                    product.highest_price = price
                if price <= product.target_price and product.alert_enabled and not product.alert_sent:
                    await self._trigger_alert(db, product, price, previous_price)
                    product.alert_sent = True
                    product.status = ProductStatus.PRICE_MET.value
            else:
                product.last_error = error
                product.last_checked = datetime.now(timezone.utc)
        except Exception as e:
            product.status = ProductStatus.ERROR.value
            product.last_error = str(e)

    async def _trigger_alert(self, db, product, current_price, previous_price):
        result = await db.execute(select(User).where(User.id == product.user_id))
        user = result.scalar_one_or_none()
        if user:
            alert_email = user.alert_email or user.email
            success = await alert_service.send_price_alert(to_email=alert_email, product_name=product.name, current_price=current_price, target_price=product.target_price, previous_price=previous_price, product_url=product.url, currency=product.currency)
            if success:
                self._alerts_sent += 1


price_scheduler = PriceCheckScheduler()
