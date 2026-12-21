"""Optional: python seed.py  -> fills MongoDB with demo data."""
from database.db import budgets, transactions
from sample_data import build_sample

rows, limits = build_sample()
transactions.insert_many(rows)
for category, limit in limits.items():
    budgets.update_one({"category": category}, {"$set": {"category": category, "limit": limit}}, upsert=True)
print(f"Added {len(rows)} demo transactions and {len(limits)} budgets.")
