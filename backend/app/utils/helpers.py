"""Delta Track - Helper Utilities"""

import re
from urllib.parse import urlparse
from typing import Optional


def detect_platform(url: str) -> str:
    domain = urlparse(url).netloc.lower()
    platform_map = {
        "amazon": ["amazon.in", "amazon.com", "amazon.co.uk"],
        "flipkart": ["flipkart.com"],
        "myntra": ["myntra.com"],
        "snapdeal": ["snapdeal.com"],
        "meesho": ["meesho.com"],
        "ajio": ["ajio.com"],
        "croma": ["croma.com"],
        "ebay": ["ebay.com", "ebay.in"],
    }
    for platform, domains in platform_map.items():
        if any(d in domain for d in domains):
            return platform
    return "other"


def extract_price_from_text(text: str) -> Optional[float]:
    if not text:
        return None
    cleaned = text.strip()
    cleaned = re.sub(r'[₹$€£¥]', '', cleaned)
    cleaned = cleaned.replace('\xa0', '').strip()
    match = re.search(r'[\d,]+\.?\d*', cleaned)
    if match:
        price_str = match.group().replace(',', '')
        try:
            return float(price_str)
        except ValueError:
            return None
    return None


def get_default_css_selector(platform: str) -> str:
    selectors = {
        "amazon": ".a-price-whole, #priceblock_ourprice, #priceblock_dealprice, .a-offscreen",
        "flipkart": "div._30jeq3, div._16Jk6d",
        "myntra": ".pdp-price strong",
        "snapdeal": ".payBlkBig",
        "meesho": "h4.sc-eDvSVe",
        "croma": ".new-price, .pdpPrice",
        "ebay": ".x-price-primary span",
    }
    return selectors.get(platform, ".price, [class*='price'], [data-price]")


def format_currency(amount: float, currency: str = "INR") -> str:
    symbols = {"INR": "₹", "USD": "$", "EUR": "€", "GBP": "£"}
    symbol = symbols.get(currency, currency)
    return f"{symbol}{amount:,.2f}"
