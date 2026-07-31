# logger_setup.py
import logging
from logging.handlers import RotatingFileHandler
from config import SYSTEM_LOG, LOG_MAX_SIZE, LOG_LEVELS

# Zorg dat de logs-directory bestaat voordat de handler 'm probeert te openen
SYSTEM_LOG.parent.mkdir(parents=True, exist_ok=True)

# Maak één gedeelde handler voor alle loggers binnen dit proces
_shared_handler = RotatingFileHandler(
    SYSTEM_LOG,
    maxBytes=LOG_MAX_SIZE,
    backupCount=1
)
_shared_formatter = logging.Formatter(
    "%(asctime)s %(name)s: %(levelname)s: %(message)s"
)
_shared_handler.setFormatter(_shared_formatter)


def get_logger(name: str):
    logger = logging.getLogger(name)

    level_name = LOG_LEVELS.get(name)
    if level_name is None:
        level_name = "WARNING"
        # Log dit via de net aangemaakte logger zelf, op WARNING-niveau,
        # zodat een vergeten registratie in config.py zichtbaar blijft
        # i.p.v. een stille KeyError elders in het systeem.
        logger.warning(
            f"'{name}' niet geregistreerd in config.LOG_LEVELS, "
            f"val terug op WARNING"
        )

    level = getattr(logging, level_name)
    logger.setLevel(level)
    logger.propagate = False

    # voorkom dubbele handlers bij meerdere imports
    if not logger.handlers:
        logger.addHandler(_shared_handler)

    return logger
