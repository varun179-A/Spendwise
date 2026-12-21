import os
os.environ["MONGO_URI"] = "mongomock://localhost"  # in-memory fake MongoDB for tests only

import pytest
from datetime import date
from app import app
from database.db import transactions, budgets, settings


@pytest.fixture()
def client():
    for c in (transactions, budgets, settings):
        c.delete_many({})
    return app.test_client()


def tx(**kw):
    base = {"type": "expense", "category": "Food", "amount": 100, "date": date.today().strftime("%Y-%m-01"),
            "description": "Lunch"}
    return {**base, **kw}


def test_health(client):
    assert client.get("/api/health").json["database"] == "connected"


def test_transaction_crud(client):
    r = client.post("/api/transactions", json=tx())
    assert r.status_code == 201
    tid = r.json["id"]
    assert len(client.get("/api/transactions").json) == 1
    assert client.put(f"/api/transactions/{tid}", json=tx(amount=250)).json["amount"] == 250
    assert client.delete(f"/api/transactions/{tid}").status_code == 200
    assert client.delete(f"/api/transactions/{tid}").status_code == 404
    assert client.delete("/api/transactions/not-an-id").status_code == 404


@pytest.mark.parametrize("bad", [tx(amount=-5), tx(amount="abc"), tx(date="2025-13-40"), tx(description="  "),
                                 tx(category="Salary"), tx(type="loan")])
def test_validation(client, bad):
    assert client.post("/api/transactions", json=bad).status_code == 400


def test_filters(client):
    client.post("/api/transactions", json=tx(description="Pizza"))
    client.post("/api/transactions", json=tx(type="income", category="Salary", description="Pay", amount=1000))
    assert len(client.get("/api/transactions?type=income").json) == 1
    assert len(client.get("/api/transactions?q=piz").json) == 1
    assert len(client.get("/api/transactions?month=1999-01").json) == 0


def test_dashboard(client):
    client.post("/api/transactions", json=tx(type="income", category="Salary", description="Pay", amount=1000))
    client.post("/api/transactions", json=tx(amount=250))
    d = client.get("/api/dashboard").json
    assert (d["income"], d["expenses"], d["balance"], d["savings_rate"]) == (1000, 250, 750, 75)
    assert d["categories"] == {"Food": 250}
    assert len(d["cashflow"]["months"]) == 4 and len(d["recent"]) == 2


def test_budgets(client):
    client.post("/api/transactions", json=tx(amount=400))
    assert client.post("/api/budgets", json={"category": "Food", "limit": 1000}).status_code == 201
    client.post("/api/budgets", json={"category": "Food", "limit": 500})  # upsert, not duplicate
    b = client.get("/api/budgets").json
    assert len(b) == 1 and b[0]["spent"] == 400 and b[0]["percent"] == 80
    assert client.post("/api/budgets", json={"category": "Nope", "limit": 5}).status_code == 400
    assert client.delete(f"/api/budgets/{b[0]['id']}").status_code == 200


def test_analytics_settings_seed_export(client):
    assert client.post("/api/seed").status_code == 201
    a = client.get("/api/analytics").json
    assert len(a["months"]) == 6 and a["categories"]
    assert client.put("/api/settings", json={"name": "Macha"}).json["name"] == "Macha"
    assert client.put("/api/settings", json={"name": ""}).status_code == 400
    assert client.get("/api/export").data.startswith(b"date,type")
    assert client.delete("/api/data").json["transactions"] > 0
