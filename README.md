# △ Delta Track — Advanced Price Monitoring Ecosystem

> A real-time, automated price-monitoring platform providing market intelligence through dual-layer web scraping, interactive analytics, and intelligent alerting.

![Python](https://img.shields.io/badge/Python-3.11+-blue?logo=python)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-green?logo=fastapi)
![SQLAlchemy](https://img.shields.io/badge/SQLAlchemy-2.0-red?logo=sqlalchemy)
![Chart.js](https://img.shields.io/badge/Chart.js-4.4-orange?logo=chart.js)
![License](https://img.shields.io/badge/License-MIT-yellow)

---

## 📋 Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Installation](#installation)
- [Usage](#usage)
- [API Documentation](#api-documentation)
- [Screenshots](#screenshots)
- [Future Scope](#future-scope)

---

## 🎯 Overview

Delta Track is designed to solve the **information asymmetry** problem in online shopping by continuously monitoring product prices across major e-commerce platforms. The system provides:

- **Automated 24/7 price monitoring** with configurable intervals
- **Dual-layer scraping engine** for both static and dynamic web pages
- **Real-time price alerts** when target prices are met
- **Interactive visualizations** for price trend analysis
- **Secure multi-user platform** with JWT authentication

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                     FRONTEND (HTML/CSS/JS)                    │
│  ┌────────────┐  ┌───────────┐  ┌──────────┐  ┌──────────┐  │
│  │  Auth Page  │  │ Dashboard │  │ Watchlist │  │ Analytics│  │
│  └──────┬─────┘  └─────┬─────┘  └────┬─────┘  └────┬─────┘  │
└─────────┼──────────────┼────────────┼─────────────┼──────────┘
          │              │            │             │
          │         REST API (JWT Auth)             │
          ▼              ▼            ▼             ▼
┌──────────────────────────────────────────────────────────────┐
│                   BACKEND (FastAPI)                           │
│  ┌──────────────────────────────────────────────────────┐    │
│  │  Auth Router  │  Products Router  │  Dashboard Router│    │
│  └───────────────┴──────────────────┴───────────────────┘    │
│                                                              │
│  ┌─────────────────────────────────────────┐                 │
│  │           SERVICE LAYER                  │                 │
│  │  ┌─────────────┐  ┌──────────────────┐  │                 │
│  │  │   Scraper    │  │   APScheduler    │  │                 │
│  │  │  ┌────────┐  │  │  (24hr polling)  │  │                 │
│  │  │  │  BS4   │  │  └──────────────────┘  │                 │
│  │  │  ├────────┤  │  ┌──────────────────┐  │                 │
│  │  │  │Playwright│ │  │  Alert Service   │  │                 │
│  │  │  └────────┘  │  │  (SMTP Email)    │  │                 │
│  │  └─────────────┘  └──────────────────┘  │                 │
│  └─────────────────────────────────────────┘                 │
│                                                              │
│  ┌──────────────────────┐  ┌──────────────────────┐          │
│  │  Anti-Detection      │  │   JWT + bcrypt Auth   │          │
│  │  • UA Rotation       │  │   • Token Mgmt        │          │
│  │  • Request Stagger   │  │   • Password Hash     │          │
│  └──────────────────────┘  └──────────────────────┘          │
└──────────────────────────────────────────────────────────────┘
                           │
                           ▼
               ┌───────────────────┐
               │  SQLite/PostgreSQL │
               │  ┌──────────────┐ │
               │  │    Users     │ │
               │  ├──────────────┤ │
               │  │   Products   │ │
               │  ├──────────────┤ │
               │  │ PriceHistory │ │
               │  └──────────────┘ │
               └───────────────────┘
```

---

## ✨ Features

### Core Features

| Feature | Description |
|---------|-------------|
| **Dual-Layer Scraping** | BeautifulSoup for static pages + Playwright for JavaScript SPAs |
| **Automated Scheduling** | APScheduler background service with 24-hour polling cycles |
| **JWT Authentication** | Secure user sessions with bcrypt password hashing |
| **Price Delta Detection** | Real-time variance calculation between current and target prices |
| **Email Alerts** | Asynchronous SMTP notifications when targets are met |
| **Interactive Charts** | Chart.js time-series visualizations with gradient fills |
| **Anti-Detection** | User-Agent rotation and request staggering |
| **Platform Detection** | Auto-detects e-commerce platforms and applies optimal selectors |

### User Experience

- 🌙 **Premium Dark Theme** with glassmorphism effects
- 📱 **Fully Responsive** design for all devices
- ⚡ **Real-time Updates** with manual scrape capability
- 🔍 **Smart Filtering** with search and status filters
- 📊 **Dashboard Analytics** with stats cards and activity feed
- 🔐 **Secure Multi-user** platform with profile management

---

## 🛠️ Tech Stack

### Backend
| Technology | Purpose |
|-----------|---------|
| Python 3.11+ | Core language |
| FastAPI | High-performance async web framework |
| SQLAlchemy 2.0 | ORM with async support |
| SQLite / PostgreSQL | Database |
| APScheduler | Background task scheduling |
| BeautifulSoup 4 | Static HTML parsing |
| Playwright | Headless browser automation |
| python-jose | JWT token handling |
| passlib + bcrypt | Password hashing |
| httpx | Async HTTP client |
| aiosmtplib | Async email delivery |
| Pydantic v2 | Data validation |

### Frontend
| Technology | Purpose |
|-----------|---------|
| HTML5 | Semantic structure |
| CSS3 | Custom design system |
| JavaScript (ES6+) | Application logic |
| Chart.js 4 | Data visualization |
| Google Fonts (Inter) | Typography |

---

## 📁 Project Structure

```
Delta Track/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py              # FastAPI application entry
│   │   ├── config.py            # Pydantic Settings configuration
│   │   ├── database.py          # SQLAlchemy async engine setup
│   │   ├── models/
│   │   │   ├── user.py          # User ORM model
│   │   │   ├── product.py       # Product tracking model
│   │   │   └── price_history.py # Time-series price data model
│   │   ├── schemas/
│   │   │   ├── user.py          # User request/response schemas
│   │   │   └── product.py       # Product & history schemas
│   │   ├── routers/
│   │   │   ├── auth.py          # Authentication endpoints
│   │   │   ├── products.py      # Product CRUD & scraping
│   │   │   └── dashboard.py     # Stats & scheduler endpoints
│   │   ├── services/
│   │   │   ├── auth.py          # JWT & bcrypt service
│   │   │   ├── scraper.py       # Dual-layer scraping engine
│   │   │   ├── scheduler.py     # APScheduler service
│   │   │   └── alerts.py        # Email alert service
│   │   └── utils/
│   │       ├── user_agents.py   # UA rotation pool
│   │       └── helpers.py       # Platform detection & helpers
│   ├── requirements.txt
│   ├── .env
│   ├── .env.example
│   └── run.py                   # Uvicorn entry point
├── frontend/
│   ├── index.html               # Auth page (Login/Register)
│   ├── dashboard.html           # Main dashboard
│   ├── css/
│   │   └── styles.css           # Complete design system
│   └── js/
│       ├── api.js               # API client module
│       ├── auth.js              # Authentication logic
│       ├── charts.js            # Chart.js configurations
│       └── dashboard.js         # Dashboard application logic
└── README.md
```

---

## 🚀 Installation

### Prerequisites

- Python 3.11 or higher
- pip (Python package manager)
- Node.js (optional, for Playwright browsers)

### Backend Setup

```bash
# 1. Navigate to backend directory
cd backend

# 2. Create virtual environment
python -m venv venv

# 3. Activate virtual environment
# Windows:
venv\Scripts\activate
# Linux/Mac:
source venv/bin/activate

# 4. Install dependencies
pip install -r requirements.txt

# 5. Install Playwright browsers (for dynamic scraping)
playwright install chromium

# 6. Configure environment variables
# Edit .env file with your settings (SMTP for email alerts)

# 7. Start the server
python run.py
```

The API will be available at `http://localhost:8000`
API documentation at `http://localhost:8000/docs`

### Frontend Setup

The frontend is a static site. You can serve it using:

```bash
# Option 1: Python HTTP server
cd frontend
python -m http.server 5500

# Option 2: VS Code Live Server extension
# Right-click index.html → Open with Live Server
```

The frontend will be available at `http://localhost:5500`

---

## 📖 Usage

1. **Register**: Create an account on the login page
2. **Add Products**: Click "Track Product" and enter the product URL and target price
3. **Monitor**: View price trends, deltas, and analytics on the dashboard
4. **Alerts**: Configure email alerts to get notified when prices drop to your target
5. **Scrape**: Manually trigger price checks or let the scheduler handle it automatically

---

## 📡 API Documentation

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login and get JWT token |
| GET | `/api/auth/me` | Get current user profile |
| PUT | `/api/auth/me` | Update profile |
| POST | `/api/auth/change-password` | Change password |

### Products

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/products/` | Add product to watchlist |
| GET | `/api/products/` | List all tracked products |
| GET | `/api/products/{id}` | Get product details |
| PUT | `/api/products/{id}` | Update product settings |
| DELETE | `/api/products/{id}` | Remove product |
| POST | `/api/products/{id}/scrape` | Manual price scrape |
| GET | `/api/products/{id}/history` | Get price history |

### Dashboard

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/dashboard/stats` | Aggregated statistics |
| GET | `/api/dashboard/scheduler/status` | Scheduler info |
| GET | `/api/dashboard/recent-activity` | Activity feed |

---

## 🔮 Future Scope

- **Mobile App**: React Native companion application
- **ML Price Prediction**: Machine learning models for price forecasting
- **Browser Extension**: One-click product tracking from any website
- **Multi-currency Support**: Real-time currency conversion
- **Social Features**: Share watchlists and price alerts with friends
- **Webhook Integration**: Slack, Discord, and Telegram notifications
- **Advanced Analytics**: Price volatility scoring and buy/wait recommendations

---

## 📝 License

This project is developed as a Final Year Major Project and is licensed under the MIT License.

---

<div align="center">
    <strong>△ Delta Track</strong> — Built with ❤️ for smarter shopping
</div>
