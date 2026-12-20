"""M8 專用 file-SQLite 測試 DB；不改變應用連線策略。"""
import os
from copy import deepcopy
from config.settings import *  # noqa: F403

DATABASES = deepcopy(DATABASES)  # noqa: F405
DATABASES['default']['TEST'] = {'NAME': os.environ['M8_TEST_DB_PATH']}
