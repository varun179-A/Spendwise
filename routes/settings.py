from flask import Blueprint, jsonify, request
from database.db import budgets, settings, transactions
from sample_data import build_sample

bp = Blueprint("settings", __name__)
DEFAULTS = {"name": "Friend"}


@bp.get("/settings")
def get_settings():
    return jsonify(_profile())


def _profile():
    doc = settings.find_one({"_id": "profile"}) or {}
    return {"name": doc.get("name", DEFAULTS["name"])}


@bp.put("/settings")
def save_settings():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name") or "").strip()
    if not 1 <= len(name) <= 30:
        return jsonify(error="Name must be 1 to 30 characters."), 400
    settings.update_one({"_id": "profile"}, {"$set": {"name": name}}, upsert=True)
    return jsonify(_profile())


@bp.post("/seed")
def seed():
    """Add demo transactions and budgets so a fresh install has something to show."""
    rows, limits = build_sample()
    if rows:
        transactions.insert_many(rows)
    for category, limit in limits.items():
        budgets.update_one({"category": category}, {"$set": {"category": category, "limit": limit}}, upsert=True)
    return jsonify(added=len(rows)), 201


@bp.delete("/data")
def clear_data():
    """Remove every transaction and budget (the name setting stays)."""
    a, b = transactions.delete_many({}), budgets.delete_many({})
    return jsonify(transactions=a.deleted_count, budgets=b.deleted_count)
