from flask import Blueprint, jsonify
from database.db import transactions, to_json
from services import change_percent, in_month, month_arg, shift_month, spending_by_category, total

bp = Blueprint("dashboard", __name__)


@bp.get("/dashboard")
def dashboard():
    """Everything the dashboard page needs for one month (?month=YYYY-MM)."""
    month = month_arg()
    items = list(transactions.find().sort([("date", -1), ("created_at", -1)]))
    this_month, last_month = in_month(items, month), in_month(items, shift_month(month, -1))
    income, expenses = total(this_month, "income"), total(this_month, "expense")
    before_income, before_expenses = total(last_month, "income"), total(last_month, "expense")
    balance = round(total(items, "income") - total(items, "expense"), 2)
    before_balance = round(balance - (income - expenses), 2)  # balance at the start of this month

    months = [shift_month(month, back) for back in range(-3, 1)]  # four months ending at the chosen one
    cashflow = {"months": months,
                "income": [total(in_month(items, m), "income") for m in months],
                "expenses": [total(in_month(items, m), "expense") for m in months]}
    rate = round((income - expenses) / income * 100) if income else 0
    return jsonify(
        month=month, balance=balance, income=income, expenses=expenses,
        savings_rate=max(rate, 0),
        changes={"balance": change_percent(balance, before_balance),
                 "income": change_percent(income, before_income),
                 "expenses": change_percent(expenses, before_expenses)},
        cashflow=cashflow,
        categories=spending_by_category(this_month),
        recent=[to_json(t) for t in this_month[:5]])
