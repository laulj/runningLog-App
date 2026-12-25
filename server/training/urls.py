from django.urls import path

from . import views

urlpatterns = [
    path("strategies", views.strategies),
    path("strategies/<int:pk>", views.strategy),
    path("runs", views.runs),
    path("runs/<int:pk>", views.run),
    path("summary", views.summary),
    path("export.csv", views.export),
]
