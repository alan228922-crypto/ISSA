import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
SECRET_KEY = os.environ.get("ISSA_SECRET_KEY") or ("development-only-not-for-production" if not os.environ.get("RENDER") else None)
if not SECRET_KEY:
    raise RuntimeError("ISSA_SECRET_KEY is required when RENDER is set")
DEBUG = False
ALLOWED_HOSTS = [host.strip() for host in os.environ.get("ALLOWED_HOSTS", ".onrender.com,localhost,127.0.0.1").split(",") if host.strip()]
ROOT_URLCONF = "config.free_urls"
INSTALLED_APPS = ["django.contrib.staticfiles"]
MIDDLEWARE = ["free_limits.FreeLimitsMiddleware"]
DATABASES = {"default": {"ENGINE": "django.db.backends.dummy"}}
LANGUAGE_CODE = "zh-hans"
USE_I18N = True
USE_TZ = True
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
STATIC_URL = "/static/"
STATICFILES_DIRS = [BASE_DIR / "projects" / "static"]
STATIC_ROOT = BASE_DIR / "staticfiles"
TEMPLATES = [{
    "BACKEND": "django.template.backends.django.DjangoTemplates",
    "DIRS": [BASE_DIR / "templates"],
    "APP_DIRS": False,
    "OPTIONS": {"context_processors": []},
}]
DATA_UPLOAD_MAX_MEMORY_SIZE = 2 * 1024 * 1024
FILE_UPLOAD_MAX_MEMORY_SIZE = 2 * 1024 * 1024
