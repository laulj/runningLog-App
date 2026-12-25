from django.contrib import admin
from django.http import HttpResponse
from django.urls import include, path, re_path

from .http import unknown


def index(request):
    return HttpResponse("The Running Log server is running. Its screens are not built yet.", content_type="text/plain")


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("accounts.urls")),
    path("api/", include("training.urls")),
    re_path(r"^api/", unknown),
    path("", index),
]
