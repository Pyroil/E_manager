# E_manager

Een zelfbouw energiemanagementsysteem voor een Raspberry Pi, dat warmtepomp-,
laadpaal- en PV-sturing combineert met dynamische energieprijzen (day-ahead).

## Wat doet dit systeem

- Leest de slimme meter uit (DSMR/P1) en berekent netto verbruik/levering.
- Haalt dagelijks de day-ahead stroomprijzen op (via [Enever.nl](https://enever.nl/))
  en rangschikt de uren van goedkoop naar duur.
- Berekent op basis van een graaddagen-model hoeveel uur de warmtepomp nodig
  heeft, en bepaalt welke uren daarvoor het goedkoopst zijn.
- Stuurt warmtepomp-, laadpaal- en PV-omvormer-setpoints bij op basis van
  actuele PV-overschot en het prijsniveau van het huidige uur.
- Toont de energiestromen visueel in een webdashboard (Flask + SVG).

Dit is de **kernlogica** (prijsberekening, sturing, dataopslag) - niet de
daadwerkelijke hardware-aansturing. Zie [Scope](#scope) hieronder.

## Architectuur

Alle communicatie tussen de losse Python-processen loopt via drie gedeelde
JSON-bestanden (`share/`), met file-locking en atomic writes
(`shared_store.py`):

- **`reader_data.json`** - geschreven door reader-scripts (metingen),
  gelezen door `E_manager.py`.
- **`setpoints.json`** - geschreven door `E_manager.py` (berekende
  setpoints), gelezen door actuator-scripts.
- **`energy.json`** - gevoed door meerdere processen, uitsluitend voor het
  webdashboard.

Zie [`DATA_CONTRACT.md`](DATA_CONTRACT.md) voor het volledige overzicht:
welke key waar naartoe geschreven wordt, en door wie.

## Scope

Deze repository bevat de kernlogica en is hardware-onafhankelijk:

| Onderdeel | Wat het doet |
|---|---|
| `E_manager.py` | Prijssturing, WP/LP/PV-setpoint-berekening, database-logging |
| `p1_reader.py` | DSMR/P1 slimme-meter-uitlezing |
| `Enever_tarieven.py` | Ophalen day-ahead prijzen |
| `energietarieven.py` | Prijsverwerking, graaddagen/WP-uren-berekening, weersverwachting |
| `webapp/` | Flask-dashboard (energiestromen-visualisatie) |
| `simulate_readers.py` | Dummy-script om het systeem te testen zonder eigen hardware |

**Niet meegenomen**: de daadwerkelijke aansturing van warmtepomp, laadpaal
en PV-omvormer (`WP_reader.py`, `LP_reader.py`, `PV_reader.py`). Die zijn
specifiek voor mijn eigen apparaten (Vaillant-warmtepomp via EBUS, Alfen
Eve-laadpaal via een combinatie van Modbus TCP en OCPP, Fronius-omvormer
via Modbus/SunSpec) en horen niet in een generiek publiceerbaar project
thuis. `DATA_CONTRACT.md` beschrijft precies welke keys zo'n script zou
moeten lezen/schrijven om zelf een vergelijkbare integratie te bouwen.

## Vereisten

- Python 3.11
- Packages: `python-dotenv`, `requests`, `APScheduler`, `Flask`,
  `Flask-Cors`, `pyserial`
- `python3-systemd` (via `apt install python3-systemd`, niet via pip -
  vereist libsystemd-dev)
- Een Enever.nl API-token (day-ahead prijzen)
- Een weerlive.nl API-token (temperatuur/graaddagen-berekening)

## Installatie

```bash
git clone https://github.com/Pyroil/E_manager.git
cd E_manager
pip install python-dotenv requests apscheduler flask flask-cors pyserial --break-system-packages
sudo apt install python3-systemd

cp .env.example .env
# vul .env in met je eigen Enever_token en Weerlive_token

python3 -c "
import sqlite3
db = sqlite3.connect('E_manager.db')
with open('schema.sql') as f:
    db.executescript(f.read())
db.commit()
"
```

Pas `config.py` aan naar jouw situatie: `P1_SERIAL_PORT` (check met
`ls /dev/serial/by-id/`), `WP_MAX_SETPOINT`, `LP_MIN_AMP`, en de overige
drempelwaardes naar wat voor jouw installatie logisch is.

## Testen zonder eigen hardware

`simulate_readers.py` simuleert alle externe reader-scripts (warmtepomp,
laadpaal, PV-omvormer) met plausibele testwaarden, zodat je `E_manager.py`
en het dashboard kunt testen zonder de daadwerkelijke apparaten:

```bash
python3 simulate_readers.py &
python3 E_manager.py &
python3 p1_reader.py &
cd webapp && python3 app.py
```

Zet `simulate_readers.py` uit zodra je eigen reader-scripts draaien.

## Credits / gebruikte externe bibliotheken

De hardware-integratiescripts (niet in deze repo, zie [Scope](#scope))
zijn gebouwd op:

- **Laadpaal (Alfen Eve)**: leesstatus/instellingen via Modbus TCP met
  [alfen_eve_modbus_tcp](https://github.com/nessnaj/alfen_eve_modbus_tcp);
  het daadwerkelijke laadvermogen (amps) wordt ingesteld via een eigen
  lokale OCPP-server, gebouwd met de [ocpp](https://github.com/mobilityhouse/ocpp)-
  library van Mobility House (OCPP 1.6) - dit vereist specifieke
  instellingen in de ACE-installer van de laadpaal om externe/smart-
  charging-sturing via OCPP mogelijk te maken.
- **Warmtepomp (Vaillant, EBUS)**: [ebusd-configuration](https://github.com/john30/ebusd-configuration) -
  de message-definities (msgdefs) voor het uitlezen/aansturen van de
  Vaillant-warmtepomp via EBUS komen hiervandaan.
- **PV-omvormer (Fronius, Modbus/SunSpec)**: `modpoll`, een
  opdrachtregel-tool voor Modbus-communicatie.

## Licentie

Dit project is gelicenseerd onder [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.nl) -
vrij te gebruiken en te delen, aanpassingen toegestaan, maar niet voor
commerciële doeleinden en met behoud van dezelfde licentie voor afgeleide
werken. Zie [LICENSE](LICENSE) voor de volledige tekst.
