from django.contrib import admin
from django.urls import include, path, re_path

from .http import unknown
from .pages import page, unknown_page

# The screens, see web/src/App.tsx
PAGES = ["", "login", "register", "runs", "runs/new", "runs/<int:pk>", "charts", "strategies"]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("accounts.urls")),
    path("api/", include("training.urls")),
    re_path(r"^api/", unknown),
    *[path(address, page) for address in PAGES],
    re_path(r"", unknown_page),
]
