from flask import Flask, jsonify, render_template
from pymongo.errors import PyMongoError
from config import Config
from database.db import client
from routes.transactions import bp as transactions_bp
from routes.dashboard import bp as dashboard_bp
from routes.analytics import bp as analytics_bp
from routes.budgets import bp as budgets_bp
from routes.settings import bp as settings_bp

app = Flask(__name__)
for blueprint in (transactions_bp, dashboard_bp, analytics_bp, budgets_bp, settings_bp):
    app.register_blueprint(blueprint, url_prefix="/api")


@app.route("/")
def home():
    return render_template("index.html")


@app.get("/api/health")
def health():
    """Shows whether Flask can reach MongoDB."""
    try:
        client.admin.command("ping")
        return jsonify(status="ok", database="connected")
    except PyMongoError:
        return jsonify(status="error", database="unreachable"), 503


@app.errorhandler(PyMongoError)
def database_error(error):
    app.logger.error(error)
    return jsonify(error="Cannot reach MongoDB. Check that the MongoDB service is running."), 503


if __name__ == "__main__":
    app.run(debug=Config.DEBUG, port=Config.PORT)
