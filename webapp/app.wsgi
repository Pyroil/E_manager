"""
WSGI-entrypoint voor Apache/mod_wsgi.

Voorbeeld Apache-configuratie (pas paden aan naar jouw installatie):

    WSGIDaemonProcess e_manager python-home=/home/pi/E_manager_generic/venv
    WSGIScriptAlias /api/E_manager /home/pi/E_manager_generic/webapp/app.wsgi

    <Directory /home/pi/E_manager_generic/webapp>
        WSGIProcessGroup e_manager
        WSGIApplicationGroup %{GLOBAL}
        Require all granted
    </Directory>

Let op: de front-end (static/js/E_manager.js) verwacht dat de route
uiteindelijk bereikbaar is op /api/E_manager/ (zie API_URL in dat bestand).
Pas de WSGIScriptAlias hierboven en/of API_URL in de JS op elkaar af.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import app as application
