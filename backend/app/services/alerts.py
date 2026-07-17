"""Delta Track - Email Alert Service"""

import logging
from typing import Optional
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from app.config import get_settings
from app.utils.helpers import format_currency

settings = get_settings()
logger = logging.getLogger("delta_track.alerts")


class AlertService:
    @staticmethod
    def _build_price_alert_html(product_name, current_price, target_price, previous_price, product_url, currency="INR"):
        savings = target_price - current_price if current_price < target_price else 0
        return f"""
        <!DOCTYPE html><html><head><meta charset="utf-8">
        <style>body{{font-family:'Segoe UI',sans-serif;background:#0f0f23;color:#e2e8f0;margin:0;padding:20px}}
        .container{{max-width:600px;margin:0 auto;background:#1a1a3e;border-radius:16px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,0.5)}}
        .header{{background:linear-gradient(135deg,#6366f1,#8b5cf6,#a855f7);padding:30px;text-align:center}}
        .header h1{{margin:0;font-size:28px;color:white;letter-spacing:2px}}
        .content{{padding:30px}}.cta{{display:block;background:linear-gradient(135deg,#6366f1,#8b5cf6);color:white;text-decoration:none;padding:15px 30px;border-radius:12px;text-align:center;font-size:16px;font-weight:bold;margin:20px 0}}</style></head>
        <body><div class="container"><div class="header"><h1>△ DELTA TRACK</h1><p style="color:rgba(255,255,255,0.8)">Price Alert Triggered</p></div>
        <div class="content"><h2 style="color:#e2e8f0">{product_name}</h2>
        <p style="font-size:24px;color:#22c55e;font-weight:bold">Current: {format_currency(current_price, currency)}</p>
        <p style="color:#f59e0b">Your Target: {format_currency(target_price, currency)}</p>
        {"<p style='color:#22c55e;font-size:20px'>💰 You save " + format_currency(savings, currency) + "!</p>" if savings > 0 else ""}
        <a href="{product_url}" class="cta">🛒 Buy Now →</a></div></div></body></html>"""

    @staticmethod
    async def send_price_alert(to_email, product_name, current_price, target_price, previous_price, product_url, currency="INR"):
        if not settings.SMTP_USER or not settings.SMTP_PASSWORD:
            logger.warning("SMTP not configured. Logging alert instead.")
            logger.info(f"[ALERT] Price alert for '{product_name}': Current={format_currency(current_price, currency)}, Target={format_currency(target_price, currency)}")
            return False
        try:
            import aiosmtplib
            html_body = AlertService._build_price_alert_html(product_name, current_price, target_price, previous_price, product_url, currency)
            message = MIMEMultipart("alternative")
            message["From"] = settings.FROM_EMAIL
            message["To"] = to_email
            message["Subject"] = f"🎯 Delta Track: Price Alert for {product_name}"
            message.attach(MIMEText(html_body, "html"))
            await aiosmtplib.send(message, hostname=settings.SMTP_HOST, port=settings.SMTP_PORT, username=settings.SMTP_USER, password=settings.SMTP_PASSWORD, use_tls=False, start_tls=True)
            logger.info(f"Price alert sent to {to_email}")
            return True
        except Exception as e:
            logger.error(f"Failed to send email: {str(e)}")
            return False


alert_service = AlertService()
