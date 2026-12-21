import math
from bson import ObjectId
from flask import Blueprint, jsonify, request
from database.db import budgets, transactions, to_json
from services import CATEGORIES, in_month, month_arg, spending_by_category

bp = Blueprint("budgets", __name__)


def read_budget():
    data = request.get_json(silent=True) or {}
    try:
        limit = float(data.get("limit"))
    except (AttributeError, TypeError, ValueError):
        return None
    if data.get("category") not in CATEGORIES or not math.isfinite(limit) or limit <= 0:
        return None
    return {"category": data["category"], "limit": round(limit, 2)}


@bp.get("/budgets")
def list_budgets():
    """Every budget plus how much was spent in the chosen month (?month=YYYY-MM)."""
    spent = spending_by_category(in_month(list(transactions.find({"type": "expense"})), month_arg()))
    result = []
    for b in budgets.find().sort("category", 1):
        b = to_json(b)
        b["spent"] = spent.get(b["category"], 0)
        b["percent"] = round(b["spent"] / b["limit"] * 100)
        result.append(b)
    return jsonify(result)


@bp.post("/budgets")
def save_budget():
    clean = read_budget()
    if not clean:
        return jsonify(error="Choose a category and a limit above zero."), 400
    # One budget per category: update it if it exists, otherwise create it
    budgets.update_one({"category": clean["category"]}, {"$set": clean}, upsert=True)
    return jsonify(clean), 201


@bp.put("/budgets/<item_id>")
def update_budget(item_id):
    clean = read_budget()
    if not clean:
        return jsonify(error="Choose a category and a limit above zero."), 400
    if not ObjectId.is_valid(item_id) or not budgets.update_one(
            {"_id": ObjectId(item_id)}, {"$set": clean}).matched_count:
        return jsonify(error="Budget not found."), 404
    return jsonify(id=item_id, **clean)


@bp.delete("/budgets/<item_id>")
def delete_budget(item_id):
    if not ObjectId.is_valid(item_id) or not budgets.delete_one({"_id": ObjectId(item_id)}).deleted_count:
        return jsonify(error="Budget not found."), 404
    return jsonify(deleted=item_id)
