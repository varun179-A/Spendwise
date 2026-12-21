"""MongoDB connection. The client connects lazily, so the app starts even if MongoDB is down."""
from pymongo import MongoClient
from config import Config

if Config.MONGO_URI.startswith("mongomock://"):
    # Only used by the automated tests (pip install -r requirements-dev.txt)
    import mongomock
    client = mongomock.MongoClient()
else:
    client = MongoClient(Config.MONGO_URI, serverSelectionTimeoutMS=3000)

db = client[Config.DB_NAME]
transactions = db["transactions"]
budgets = db["budgets"]
settings = db["settings"]


def to_json(doc):
    """ObjectId cannot be sent as JSON, so turn _id into a string called id."""
    doc = dict(doc)
    doc["id"] = str(doc.pop("_id"))
    return doc
