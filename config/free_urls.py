from django.conf import settings
from django.urls import path, re_path
from django.views.static import serve
from free_views import (
    free_workspace,
    healthz,
    free_save,
    free_check,
    free_analyze,
    free_runs,
    free_prediction_current,
    free_prediction_stub,
)

urlpatterns = [
    path("", free_workspace, name="free_workspace"),
    path("projects/free/workspace/", free_workspace),
    path("healthz", healthz),
    path("free/model/save/", free_save),
    path("free/model/check/", free_check),
    path("free/analyze/", free_analyze),
    path("free/runs/", free_runs),
    path("free/predictions/current/", free_prediction_current),
    path("free/predictions/", free_prediction_stub),
    re_path(r"^free/predictions/(?P<prediction_id>[^/]+)/complete/$", free_prediction_stub),
    re_path(r"^static/(?P<path>.*)$", serve, {"document_root": settings.STATICFILES_DIRS[0]}),
]
