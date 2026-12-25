"""python manage.py demo: an account named demo with five weeks of runs, to look around in."""
import secrets
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from accounts.models import User
from training.models import Lap, Run

HALF, SPEED, EASY = "Half marathon", "5k speed", "Easy miles"
# How many days ago, strategy, metres, seconds, laps, note
RUNS = [
    (34, HALF, 10000, 3450, [], ""),
    (29, SPEED, 5000, 1545, [314, 311, 309, 307, 304], ""),
    (27, HALF, 11000, 3762, [], ""),
    (24, EASY, 5000, 1650, [], ""),
    (22, SPEED, 5000, 1530, [312, 308, 306, 304, 300], ""),
    (20, HALF, 12000, 4080, [], ""),
    (17, EASY, 6000, 1962, [], ""),
    (15, SPEED, 5000, 1515, [308, 306, 303, 301, 297], ""),
    (13, HALF, 14000, 4732, [], ""),
    (10, EASY, 6000, 1938, [], ""),
    (8, SPEED, 5000, 1498, [304, 302, 300, 298, 294], ""),
    (6, HALF, 15000, 5040, [], "Second half faster than the first"),
    (3, EASY, 7000, 2254, [], ""),
    (1, SPEED, 5000, 1483, [301, 299, 297, 295, 291], ""),
    (1, EASY, 3000, 1020, [], "Evening jog"),
]


class Command(BaseCommand):
    help = "Creates the account demo, or resets it, and fills it with sample runs."

    def add_arguments(self, parser):
        parser.add_argument("--password", help="Without one, a new password is made and shown.")

    @transaction.atomic
    def handle(self, *args, password=None, **options):
        password = password or secrets.token_urlsafe(9)
        user, _ = User.objects.get_or_create(username="demo")
        user.set_password(password)
        user.save()
        user.runs.all().delete()
        user.strategies.all().delete()
        strategies = {name: user.strategies.create(name=name) for name in (HALF, SPEED, EASY)}
        today = timezone.localdate()
        for days_ago, strategy, distance_m, duration_s, laps, note in RUNS:
            run = Run.objects.create(
                user=user,
                strategy=strategies[strategy],
                run_date=today - timedelta(days=days_ago),
                distance_m=distance_m,
                duration_s=duration_s,
                note=note,
            )
            Lap.objects.bulk_create(Lap(run=run, position=i, duration_s=lap) for i, lap in enumerate(laps, 1))
        self.stdout.write(f"Sign in as demo with the password {password}")
