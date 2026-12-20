"""僅用於 M7 檔案型 SQLite 併發驗證，不改變應用配置。"""
import os
from copy import deepcopy
from config.settings import *  # noqa: F403

DATABASES = deepcopy(DATABASES)  # noqa: F405
DATABASES['default']['TEST'] = {'NAME': os.environ['M7_TEST_DB_PATH']}
