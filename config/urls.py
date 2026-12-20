"""專案路由將在 M2 按應用註冊。"""
from django.urls import include, path

urlpatterns = [
    path("accounts/", include("accounts.urls")),
    path("events/", include("accounts.urls_business")),
    path("events/", include("projects.event_urls")),
    path("competitions/", include("competitions.urls")),
    path("projects/", include("materials.urls")),
    path("projects/", include("projects.urls")),
    path("projects/", include("learning.urls")),
]
