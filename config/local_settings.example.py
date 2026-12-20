"""本機開發配置示例；複製為local_settings.py，真實金鑰只從環境讀取。"""
import os
from pathlib import Path
from .settings import *

SECRET_KEY = os.environ['ISSA_SECRET_KEY']
ALLOWED_HOSTS = ['127.0.0.1', 'localhost']
DATABASES = {'default': {'ENGINE': 'django.db.backends.sqlite3', 'NAME': Path(os.environ.get('ISSA_DB_PATH', BASE_DIR / 'db.sqlite3'))}}
SESSION_COOKIE_NAME = 'issa_local_session'
CSRF_COOKIE_NAME = 'issa_local_csrf'
