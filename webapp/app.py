#!/usr/bin/python3.11
"""
Losse Flask-app, alleen de energie-dashboard-route - losgekoppeld van
een eventuele grotere huis-brede Flask-app (deGiro/pyrolyse/etc. horen
hier niet in thuis).

Lokaal testen (zonder Apache/WSGI):
    python3.11 app.py
    -> http://localhost:5001/E_manager/

In productie via Apache/mod_wsgi: zie app.wsgi.
"""
import sys
import json
from pathlib import Path

# config.py staat een niveau hoger (in de hoofdmap van het project)
sys.path.append(str(Path(__file__).resolve().parent.parent))

from flask import Flask, jsonify, render_template
from flask_cors import CORS

from logger_setup import get_logger
from config import ENERGY_JSON

logger = get_logger("FlaskApp")

app = Flask(__name__)
CORS(app)


def read_energy_data():
    if not ENERGY_JSON.exists():
        logger.error("energy.json bestaat niet")
        return {"error": "file_not_found"}
    try:
        with open(ENERGY_JSON, encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:
        logger.error(f"Fout bij laden energy data: {e}")
        return {"error": "file_not_found"}


@app.route('/')
def index():
    return render_template('E_manager.html')


@app.route('/E_manager/', methods=['GET'])
def get_energy_data():
    data = read_energy_data()
    if isinstance(data, dict) and "error" in data:
        return jsonify(data), 503
    return jsonify(data)


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5001, debug=True)
