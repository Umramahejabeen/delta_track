"""Delta Track - Dual-Layer Scraping Engine"""

import asyncio
import logging
import random
import json
from typing import Optional, Tuple

import httpx
from bs4 import BeautifulSoup

from app.config import get_settings
from app.utils.user_agents import get_random_headers, get_random_user_agent
from app.utils.helpers import detect_platform, extract_price_from_text, get_default_css_selector

settings = get_settings()
logger = logging.getLogger("delta_track.scraper")


class ScraperEngine:
    """Dual-layer web scraping engine: BS4 for static, Playwright for dynamic."""

    DYNAMIC_PLATFORMS = {"flipkart", "myntra", "ajio", "meesho", "nykaa", "tata_cliq"}

    async def scrape_price(self, url: str, css_selector: Optional[str] = None, scraper_type: str = "auto", platform: Optional[str] = None) -> Tuple[Optional[float], str, Optional[str]]:
        if not platform:
            platform = detect_platform(url)
        if not css_selector:
            css_selector = get_default_css_selector(platform)

        delay = random.uniform(settings.REQUEST_DELAY_MIN, settings.REQUEST_DELAY_MAX)
        logger.info(f"Staggering request by {delay:.1f}s for anti-detection")
        await asyncio.sleep(delay)

        if scraper_type == "beautifulsoup":
            return await self._scrape_with_bs4(url, css_selector)
        elif scraper_type == "playwright":
            return await self._scrape_with_playwright(url, css_selector)
        else:
            if platform in self.DYNAMIC_PLATFORMS:
                return await self._scrape_with_playwright(url, css_selector)
            price, scraper, error = await self._scrape_with_bs4(url, css_selector)
            if price is not None:
                return price, scraper, None
            logger.info("BeautifulSoup failed, falling back to Playwright")
            return await self._scrape_with_playwright(url, css_selector)

    async def _scrape_with_bs4(self, url: str, css_selector: str) -> Tuple[Optional[float], str, Optional[str]]:
        try:
            headers = get_random_headers()
            logger.info(f"[BS4] Scraping: {url[:80]}...")
            async with httpx.AsyncClient(follow_redirects=True, timeout=30.0, headers=headers) as client:
                response = await client.get(url)
                response.raise_for_status()

            soup = BeautifulSoup(response.text, "lxml")
            selectors = [s.strip() for s in css_selector.split(",")]
            for selector in selectors:
                elements = soup.select(selector)
                for element in elements:
                    text = element.get_text(strip=True)
                    price = extract_price_from_text(text)
                    if price and price > 0:
                        logger.info(f"[BS4] Found price: {price}")
                        return price, "beautifulsoup", None

            # Fallback: meta tags
            meta_price = soup.find("meta", {"property": "product:price:amount"})
            if meta_price and meta_price.get("content"):
                price = extract_price_from_text(meta_price["content"])
                if price:
                    return price, "beautifulsoup", None

            # Fallback: JSON-LD
            for script in soup.find_all("script", {"type": "application/ld+json"}):
                try:
                    data = json.loads(script.string)
                    if isinstance(data, dict):
                        price_val = data.get("offers", {}).get("price") or data.get("offers", {}).get("lowPrice")
                        if price_val:
                            return float(price_val), "beautifulsoup", None
                except (json.JSONDecodeError, ValueError, AttributeError):
                    continue

            return None, "beautifulsoup", "Price element not found with BeautifulSoup"
        except httpx.HTTPStatusError as e:
            return None, "beautifulsoup", f"HTTP {e.response.status_code}"
        except Exception as e:
            return None, "beautifulsoup", f"BS4 error: {str(e)}"

    async def _scrape_with_playwright(self, url: str, css_selector: str) -> Tuple[Optional[float], str, Optional[str]]:
        try:
            from playwright.async_api import async_playwright

            logger.info(f"[Playwright] Scraping: {url[:80]}...")
            async with async_playwright() as p:
                browser = await p.chromium.launch(headless=True, args=["--no-sandbox", "--disable-setuid-sandbox", "--disable-blink-features=AutomationControlled"])
                context = await browser.new_context(user_agent=get_random_user_agent(), viewport={"width": 1920, "height": 1080}, locale="en-IN")
                await context.add_init_script("Object.defineProperty(navigator, 'webdriver', {get: () => false});")
                page = await context.new_page()
                await page.goto(url, wait_until="domcontentloaded", timeout=30000)
                await page.wait_for_timeout(3000)

                selectors = [s.strip() for s in css_selector.split(",")]
                for selector in selectors:
                    try:
                        elements = await page.query_selector_all(selector)
                        for element in elements:
                            text = await element.text_content()
                            if text:
                                price = extract_price_from_text(text.strip())
                                if price and price > 0:
                                    logger.info(f"[Playwright] Found price: {price}")
                                    await browser.close()
                                    return price, "playwright", None
                    except Exception:
                        continue
                await browser.close()
                return None, "playwright", "Price element not found with Playwright"
        except ImportError:
            return None, "playwright", "Playwright not installed. Run: playwright install chromium"
        except Exception as e:
            return None, "playwright", f"Playwright error: {str(e)}"

    async def scrape_product_image(self, url: str, platform: str = "other") -> Optional[str]:
        try:
            headers = get_random_headers()
            async with httpx.AsyncClient(follow_redirects=True, timeout=20.0, headers=headers) as client:
                response = await client.get(url)
            soup = BeautifulSoup(response.text, "lxml")
            og_image = soup.find("meta", {"property": "og:image"})
            if og_image and og_image.get("content"):
                return og_image["content"]
            return None
        except Exception:
            return None


scraper_engine = ScraperEngine()
