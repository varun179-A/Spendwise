"""Demo data, always generated relative to today so the dashboard looks alive."""
from datetime import date, datetime, timezone
from services import shift_month

# (day of month, type, category, description, amount)
TEMPLATE = [
    (1, "income", "Salary", "Salary", 45000), (20, "income", "Freelance", "Freelance Work", 8000),
    (3, "expense", "Bills", "Rent share", 6500), (4, "expense", "Food", "Groceries", 2500),
    (6, "expense", "Transport", "Metro card recharge", 1200), (8, "expense", "Shopping", "New headphones", 2200),
    (11, "expense", "Food", "Dinner with friends", 1800), (13, "expense", "Entertainment", "Movie night", 900),
    (15, "expense", "Education", "Online course", 1500), (18, "expense", "Food", "Weekend groceries", 1900),
    (21, "expense", "Health", "Pharmacy", 650), (24, "expense", "Transport", "Cab rides", 1600),
]
BUDGETS = {"Food": 10000, "Transport": 5000, "Shopping": 5000, "Entertainment": 3000}


def build_sample(months=4):
    today, rows = date.today(), []
    for back in range(months):
        month = shift_month(today.strftime("%Y-%m"), -back)
        scale = 1 + (back % 2) * 0.1 - back * 0.04  # vary the months a little
        for day, kind, category, description, amount in TEMPLATE:
            if back == 0 and day > today.day:
                continue  # nothing in the future
            rows.append({"type": kind, "category": category, "description": description,
                         "amount": round(amount if kind == "income" else amount * scale, 2),
                         "date": f"{month}-{day:02d}",
                         "created_at": datetime.now(timezone.utc).isoformat()})
    return rows, BUDGETS
