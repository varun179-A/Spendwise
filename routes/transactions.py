import csv
import io
import math
from datetime import datetime, timezone
from bson import ObjectId
from flask import Blueprint, Response, jsonify, request
from database.db import transactions, to_json
from services import CATEGORIES, SOURCES

bp = Blueprint("transactions", __name__)


def validate(data):
    """Return (clean_data, None) or (None, error_message)."""
    if not isinstance(data, dict):
        return None, "Send the transaction as JSON."
    kind = data.get("type")
    if kind not in ("income", "expense"):
        return None, "Type must be income or expense."
    if data.get("category") not in (SOURCES if kind == "income" else CATEGORIES):
        return None, "Choose a valid source or category."
    try:
        amount = round(float(data.get("amount")), 2)
    except (TypeError, ValueError):
        return None, "Enter a valid amount."
    if not math.isfinite(amount) or amount <= 0:
        return None, "Amount must be greater than zero."
    date = str(data.get("date", ""))
    try:
        if datetime.strptime(date, "%Y-%m-%d").strftime("%Y-%m-%d") != date:
            raise ValueError
    except ValueError:
        return None, "Enter a valid date."
    description = str(data.get("description") or "").strip()
    if not 1 <= len(description) <= 80:
        return None, "Description is required (up to 80 characters)."
    return {"type": kind, "category": data["category"], "amount": amount,
            "date": date, "description": description}, None


def query_from_args():
    """Optional filters: ?month=YYYY-MM&type=&category=&q="""
    query = {}
    month = request.args.get("month", "")
    if month:
        query["date"] = {"$regex": "^" + month.replace("-", r"\-")} if len(month) == 7 else month
    if request.args.get("type") in ("income", "expense"):
        query["type"] = request.args["type"]
    if request.args.get("category"):
        query["category"] = request.args["category"]
    if request.args.get("q"):
        import re
        query["description"] = {"$regex": re.escape(request.args["q"]), "$options": "i"}
    return query


@bp.get("/transactions")
def list_transactions():
    direction = 1 if request.args.get("sort") == "oldest" else -1
    cursor = transactions.find(query_from_args()).sort([("date", direction), ("created_at", direction)])
    return jsonify([to_json(doc) for doc in cursor])


@bp.post("/transactions")
def add_transaction():
    clean, error = validate(request.get_json(silent=True))
    if error:
        return jsonify(error=error), 400
    clean["created_at"] = datetime.now(timezone.utc).isoformat()
    result = transactions.insert_one(clean)
    clean["_id"] = result.inserted_id
    return jsonify(to_json(clean)), 201


@bp.put("/transactions/<item_id>")
def update_transaction(item_id):
    clean, error = validate(request.get_json(silent=True))
    if error:
        return jsonify(error=error), 400
    if not ObjectId.is_valid(item_id) or not transactions.update_one(
            {"_id": ObjectId(item_id)}, {"$set": clean}).matched_count:
        return jsonify(error="Transaction not found."), 404
    return jsonify(id=item_id, **clean)


@bp.delete("/transactions/<item_id>")
def delete_transaction(item_id):
    if not ObjectId.is_valid(item_id) or not transactions.delete_one(
            {"_id": ObjectId(item_id)}).deleted_count:
        return jsonify(error="Transaction not found."), 404
    return jsonify(deleted=item_id)


@bp.get("/export")
def export_csv():
    """Download every transaction as a CSV file."""
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(["date", "type", "category", "description", "amount"])
    for t in transactions.find().sort("date", -1):
        # Prefix risky leading characters so spreadsheet apps never run a description as a formula
        description = t["description"]
        if description[:1] in "=+-@":
            description = "'" + description
        writer.writerow([t["date"], t["type"], t["category"], description, t["amount"]])
    return Response(out.getvalue(), mimetype="text/csv",
                    headers={"Content-Disposition": "attachment; filename=spendwise-transactions.csv"})
