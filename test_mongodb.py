
import os
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()

try:
    uri = os.getenv("MONGO_URI")

    client = MongoClient(
        uri,
        serverSelectionTimeoutMS=10000
    )

    client.admin.command("ping")

    print("SUCCESS: MongoDB Connected!")

    db = client[os.getenv("DB_NAME", "spendwise")]
    print("Database:", db.name)

    client.close()

except Exception as e:
    print("FAILED: MongoDB Connection Error")
    print("Reason:", e)
