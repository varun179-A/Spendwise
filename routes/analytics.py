from flask import Blueprint, jsonify
from database.db import transactions
from services import in_month, month_arg, shift_month, spending_by_category, total

bp = Blueprint("analytics", __name__)


@bp.get("/analytics")
def analytics():
    """Six months of income and expenses ending at ?month=, plus that month's spending detail."""
    month = month_arg()
    items = list(transactions.find())
    months = [shift_month(month, back) for back in range(-5, 1)]
    grouped = [in_month(items, m) for m in months]
    this_month = grouped[-1]
    days = {}
    for t in this_month:
        if t["type"] == "expense":
            days[t["date"]] = round(days.get(t["date"], 0) + t["amount"], 2)
    expenses = [t for t in this_month if t["type"] == "expense"]
    biggest = max(expenses, key=lambda t: t["amount"], default=None)
    return jsonify(
        month=month, months=months,
        income=[total(g, "income") for g in grouped],
        expenses=[total(g, "expense") for g in grouped],
        categories=spending_by_category(this_month),
        daily=dict(sorted(days.items())),
        biggest=None if not biggest else {"description": biggest["description"], "amount": biggest["amount"],
                                          "category": biggest["category"], "date": biggest["date"]},
        average_expense=round(sum(t["amount"] for t in expenses) / len(expenses), 2) if expenses else 0)
