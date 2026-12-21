# SpendWise – Personal Expense Tracker

Flask + MongoDB + vanilla HTML/CSS/JavaScript + Chart.js. Dark dashboard with cashflow chart, category donut, budgets, analytics, search, filters, month picker and a responsive layout (phone, tablet, laptop).

## Project layout
```
app.py                 Flask app, page route, /api/health
config.py              Reads .env (MONGO_URI, DB_NAME, FLASK_DEBUG, PORT)
database/db.py         MongoDB connection + collections
services.py            Shared calculations (month math, totals, categories)
sample_data.py, seed.py  Demo data
routes/                transactions.py, dashboard.py, analytics.py, budgets.py, settings.py
templates/index.html   The single page
static/css/style.css   Styles (responsive)
static/js/script.js    All front-end behaviour
tests/test_api.py      Backend tests (use an in-memory fake MongoDB)
preview/               Standalone no-backend preview (see below)
```

## Requirements
- Python 3.10+
- MongoDB Community Server running locally (default port 27017) **or** a MongoDB Atlas connection string
- Internet access in the browser (Chart.js and the Manrope font load from CDNs)

## Setup (Windows, VS Code terminal)
```
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
python app.py
```
macOS / Linux: `python3 -m venv venv && source venv/bin/activate`, then `cp .env.example .env`.

Open http://127.0.0.1:5000. For demo data, open **Settings → Load demo data** or run `python seed.py`.

Edit `.env` to use Atlas or a different database name. Never commit `.env`.

## API
| Method | Route | Purpose |
|---|---|---|
| GET | /api/health | Flask and MongoDB status |
| GET, POST | /api/transactions | List (filters: month, type, category, q, sort) / create |
| PUT, DELETE | /api/transactions/<id> | Update / delete |
| GET | /api/dashboard?month=YYYY-MM | Cards, cashflow, categories, recent |
| GET | /api/analytics?month=YYYY-MM | Six-month trend, daily spending |
| GET, POST | /api/budgets | List with spent amount / create or update per category |
| PUT, DELETE | /api/budgets/<id> | Update / delete |
| GET, PUT | /api/settings | Display name |
| POST | /api/seed | Add demo data |
| DELETE | /api/data | Delete all transactions and budgets |
| GET | /api/export | CSV download |

Inspect data in MongoDB Compass: `mongodb://localhost:27017` → `spendwise`.

## Tests
```
pip install -r requirements-dev.txt
pytest
```

## Standalone preview (no Flask, no MongoDB)
`python preview/build_preview.py` creates `preview/spendwise-preview.html` from the real `index.html`, `style.css` and `script.js`, plus `preview/mock-api.js`, which answers the same /api routes using browser storage. Open that file directly in a browser. It is a demo only; the real app never uses the mock.

## Shortcuts
I add income · E add expense · D dashboard · / search
