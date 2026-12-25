from django.conf import settings
from django.db import models
from django.db.models import Q
from django.db.models.functions import Lower

from .units import pace


class Strategy(models.Model):
    """A name for a way to train, such as "Half marathon"."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, models.CASCADE, related_name="strategies")
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["id"]
        verbose_name_plural = "strategies"
        constraints = [models.UniqueConstraint("user", Lower("name"), name="strategy_name_once_per_user")]

    def __str__(self):
        return self.name


class Run(models.Model):
    """One run, on the calendar day that the runner picked."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, models.CASCADE, related_name="runs")
    # The record matters more than its label: deleting a strategy keeps its runs
    strategy = models.ForeignKey(Strategy, models.SET_NULL, null=True, blank=True, related_name="runs")
    run_date = models.DateField()
    distance_m = models.PositiveIntegerField("distance in metres")
    duration_s = models.PositiveIntegerField("time in seconds")
    note = models.TextField(blank=True)

    class Meta:
        ordering = ["-run_date", "-id"]
        indexes = [models.Index(fields=["user", "-run_date", "-id"], name="run_newest_first")]
        constraints = [
            models.CheckConstraint(condition=Q(distance_m__gt=0), name="run_distance_above_0"),
            models.CheckConstraint(condition=Q(duration_s__gt=0), name="run_time_above_0"),
        ]

    def __str__(self):
        return f"{self.distance_m} m on {self.run_date}"

    @property
    def pace(self):
        return pace(self.distance_m, self.duration_s)


class Lap(models.Model):
    """One lap. Its owner is the owner of the run."""

    run = models.ForeignKey(Run, models.CASCADE, related_name="laps")
    position = models.PositiveSmallIntegerField()
    duration_s = models.PositiveIntegerField("time in seconds")

    class Meta:
        ordering = ["position"]
        constraints = [
            models.UniqueConstraint(fields=["run", "position"], name="lap_position_once_per_run"),
            models.CheckConstraint(condition=Q(position__gt=0), name="lap_position_from_1"),
            models.CheckConstraint(condition=Q(duration_s__gt=0), name="lap_time_above_0"),
        ]

    def __str__(self):
        return f"Lap {self.position}"
