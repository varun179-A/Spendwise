"""Shared calculations used by the dashboard, analytics and budget routes."""
from datetime import date, datetime
from flask import request

SOURCES = ["Salary", "Pocket Money", "Freelance", "Business", "Other"]
CATEGORIES = ["Food", "Transport", "Shopping", "Education", "Entertainment", "Health", "Bills", "Other"]


def current_month():
    return date.today().strftime("%Y-%m")


def month_arg():
    """Read ?month=YYYY-MM, falling back to the current month."""
    value = request.args.get("month", "")
    try:
        return datetime.strptime(value, "%Y-%m").strftime("%Y-%m")
    except ValueError:
        return current_month()


def shift_month(month, delta):
    year, index = divmod(int(month[:4]) * 12 + int(month[5:7]) - 1 + delta, 12)
    return f"{year}-{index + 1:02d}"


def total(items, kind):
    return round(sum(t["amount"] for t in items if t["type"] == kind), 2)


def in_month(items, month):
    return [t for t in items if t["date"].startswith(month)]


def spending_by_category(items):
    result = {}
    for t in items:
        if t["type"] == "expense":
            result[t["category"]] = round(result.get(t["category"], 0) + t["amount"], 2)
    return dict(sorted(result.items(), key=lambda kv: -kv[1]))


def change_percent(now, before):
    """Percent change versus the previous month. None when there is nothing to compare with."""
    if not before:
        return None
    return round((now - before) / abs(before) * 100)
