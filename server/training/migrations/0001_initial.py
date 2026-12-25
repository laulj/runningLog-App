import django.db.models.deletion
import django.db.models.functions.text
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True

    dependencies = [migrations.swappable_dependency(settings.AUTH_USER_MODEL)]

    operations = [
        migrations.CreateModel(
            name="Strategy",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=150)),
                ("description", models.TextField(blank=True)),
                (
                    "user",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="strategies",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "verbose_name_plural": "strategies",
                "ordering": ["id"],
                "constraints": [
                    models.UniqueConstraint(
                        models.F("user"),
                        django.db.models.functions.text.Lower("name"),
                        name="strategy_name_once_per_user",
                    )
                ],
            },
        ),
        migrations.CreateModel(
            name="Run",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("run_date", models.DateField()),
                ("distance_m", models.PositiveIntegerField(verbose_name="distance in metres")),
                ("duration_s", models.PositiveIntegerField(verbose_name="time in seconds")),
                ("note", models.TextField(blank=True)),
                (
                    "strategy",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="runs",
                        to="training.strategy",
                    ),
                ),
                (
                    "user",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="runs",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "ordering": ["-run_date", "-id"],
                "indexes": [models.Index(fields=["user", "-run_date", "-id"], name="run_newest_first")],
                "constraints": [
                    models.CheckConstraint(
                        condition=models.Q(("distance_m__gt", 0)), name="run_distance_above_0"
                    ),
                    models.CheckConstraint(condition=models.Q(("duration_s__gt", 0)), name="run_time_above_0"),
                ],
            },
        ),
        migrations.CreateModel(
            name="Lap",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("position", models.PositiveSmallIntegerField()),
                ("duration_s", models.PositiveIntegerField(verbose_name="time in seconds")),
                (
                    "run",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE, related_name="laps", to="training.run"
                    ),
                ),
            ],
            options={
                "ordering": ["position"],
                "constraints": [
                    models.UniqueConstraint(fields=("run", "position"), name="lap_position_once_per_run"),
                    models.CheckConstraint(condition=models.Q(("position__gt", 0)), name="lap_position_from_1"),
                    models.CheckConstraint(condition=models.Q(("duration_s__gt", 0)), name="lap_time_above_0"),
                ],
            },
        ),
    ]
