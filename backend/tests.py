import base64
import datetime
import os
import stat
import tempfile
from pathlib import Path
from unittest import mock

from django.core.cache import cache
from django.test import SimpleTestCase
from rest_framework.test import APITestCase

from runningApp.settings.secret import load_secret_key

from .dates import local_day_bounds
from .models import Lap, Log, Strategy, User

UTC = datetime.timezone.utc


class ApiTestCase(APITestCase):
    def setUp(self):
        # The login limit is counted in the cache
        cache.clear()
        self.alice = User.objects.create_user("alice", password="run-far-2026")
        self.bob = User.objects.create_user("bob", password="run-fast-2026")
        self.strategy = Strategy.objects.create(user=self.alice, name="tempo")
        self.client.force_authenticate(self.alice)

    def add_log(self, date, strategy=None):
        strategy = strategy or self.strategy
        return self.client.post(
            "/api/log/",
            {"strategy": f"/api/strategy/{strategy.pk}/", "date": date, "duration": 25.5, "distance": 5000},
            format="json",
        )


class LogTests(ApiTestCase):
    def test_second_run_on_a_day_gets_a_clear_error(self):
        self.assertEqual(self.add_log("2026-12-23T18:00:00+08:00").status_code, 201)

        response = self.add_log("2026-12-23T20:00:00+08:00")

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json(), {"date": ["This strategy already has a run on 2026-12-23."]})
        self.assertEqual(Log.objects.count(), 1)

    def test_day_is_the_runners_own_and_not_the_utc_day(self):
        # 6:30 AM on the 23rd in Malaysia is still the 22nd in UTC
        self.assertEqual(self.add_log("2026-12-22T18:00:00+08:00").status_code, 201)
        self.assertEqual(self.add_log("2026-12-23T06:30:00+08:00").status_code, 201)
        self.assertEqual(self.add_log("2026-12-23T21:00:00+08:00").status_code, 400)

    def test_same_day_is_allowed_in_another_strategy(self):
        other = Strategy.objects.create(user=self.alice, name="easy")

        self.assertEqual(self.add_log("2026-12-23T18:00:00+08:00").status_code, 201)
        self.assertEqual(self.add_log("2026-12-23T18:00:00+08:00", other).status_code, 201)

    def test_log_without_a_date_is_dated_now(self):
        response = self.client.post(
            "/api/log/",
            {"strategy": f"/api/strategy/{self.strategy.pk}/", "duration": 25.5, "distance": 5000},
            format="json",
        )

        self.assertEqual(response.status_code, 201)

    def test_log_cannot_use_another_users_strategy(self):
        theirs = Strategy.objects.create(user=self.bob, name="tempo")

        self.assertEqual(self.add_log("2026-12-23T18:00:00+08:00", theirs).status_code, 400)
        self.assertEqual(Log.objects.count(), 0)


class LapTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.log = Log.objects.create(user=self.alice, strategy=self.strategy, duration=25, distance=5000)

    def add_lap(self, log, order=0):
        return self.client.post("/api/lap/", {"log": log.pk, "order": order, "duration": 5}, format="json")

    def test_lap_is_added_to_an_own_run(self):
        response = self.add_lap(self.log)

        self.assertEqual(response.status_code, 201)
        # The frontend matches laps to runs by this number
        self.assertEqual(response.json()["log"], self.log.pk)
        self.assertEqual(Lap.objects.get().user, self.alice)

    def test_lap_cannot_be_added_to_another_users_run(self):
        self.client.force_authenticate(self.bob)

        self.assertEqual(self.add_lap(self.log).status_code, 400)
        self.assertEqual(Lap.objects.count(), 0)

    def test_lap_cannot_be_moved_to_another_users_run(self):
        strategy = Strategy.objects.create(user=self.bob, name="tempo")
        theirs = Log.objects.create(user=self.bob, strategy=strategy, duration=25, distance=5000)
        lap = Lap.objects.create(user=self.alice, log=self.log, order=0, duration=5)

        response = self.client.patch(f"/api/lap/{lap.pk}/", {"log": theirs.pk}, format="json")

        self.assertEqual(response.status_code, 400)
        lap.refresh_from_db()
        self.assertEqual(lap.log, self.log)

    def test_repeated_lap_gets_a_clear_error(self):
        self.assertEqual(self.add_lap(self.log).status_code, 201)

        response = self.add_lap(self.log)

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json(), {"order": ["This run already has a lap 0."]})


class OwnershipTests(ApiTestCase):
    def test_other_users_records_cannot_be_read_or_deleted(self):
        log = Log.objects.create(user=self.alice, strategy=self.strategy, duration=25, distance=5000)
        lap = Lap.objects.create(user=self.alice, log=log, order=0, duration=5)
        self.client.force_authenticate(self.bob)

        for path in (f"/api/strategy/{self.strategy.pk}/", f"/api/log/{log.pk}/", f"/api/lap/{lap.pk}/"):
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 404)
                self.assertEqual(self.client.delete(path).status_code, 404)
        self.assertEqual(Lap.objects.count(), 1)


class SignInTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.client.force_authenticate(None)

    def sign_in(self, password):
        return self.client.post("/api/token/", {"username": "alice", "password": password}, format="json")

    def test_token_signs_in(self):
        access = self.sign_in("run-far-2026").json()["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")

        self.assertEqual(self.client.get("/api/strategy/").status_code, 200)

    def test_password_is_not_accepted_on_every_request(self):
        password = base64.b64encode(b"alice:run-far-2026").decode()
        self.client.credentials(HTTP_AUTHORIZATION=f"Basic {password}")

        self.assertEqual(self.client.get("/api/strategy/").status_code, 401)

    def test_login_attempts_are_limited(self):
        codes = [self.sign_in("wrong").status_code for _ in range(11)]

        self.assertEqual(codes, [401] * 10 + [429])

    def test_other_sites_may_not_call_the_api(self):
        response = self.client.get("/api/strategy/", HTTP_ORIGIN="https://example.com")

        self.assertNotIn("Access-Control-Allow-Origin", response)


class LocalDayTests(SimpleTestCase):
    def test_early_morning_in_malaysia(self):
        moment = datetime.datetime(2026, 12, 22, 22, 30, tzinfo=UTC)

        day, start, end = local_day_bounds(moment, "2026-12-23T06:30:00+08:00")

        self.assertEqual(day, datetime.date(2026, 12, 23))
        self.assertEqual(start, datetime.datetime(2026, 12, 22, 16, tzinfo=UTC))
        self.assertEqual(end, datetime.datetime(2026, 12, 23, 16, tzinfo=UTC))

    def test_without_an_offset_the_day_is_utc(self):
        moment = datetime.datetime(2026, 12, 22, 22, 30, tzinfo=UTC)

        self.assertEqual(local_day_bounds(moment)[0], datetime.date(2026, 12, 22))


class SecretKeyTests(SimpleTestCase):
    def test_key_is_kept_between_starts(self):
        with tempfile.TemporaryDirectory() as folder, mock.patch.dict(os.environ):
            os.environ.pop("SECRET_KEY", None)
            path = Path(folder) / ".secret_key"

            first = load_secret_key(path)

            self.assertGreaterEqual(len(first), 50)
            self.assertEqual(load_secret_key(path), first)
            if os.name == "posix":
                self.assertEqual(stat.S_IMODE(path.stat().st_mode), 0o600)

    def test_environment_comes_first(self):
        with tempfile.TemporaryDirectory() as folder, mock.patch.dict(os.environ, {"SECRET_KEY": "from-env"}):
            path = Path(folder) / ".secret_key"

            self.assertEqual(load_secret_key(path), "from-env")
            self.assertFalse(path.exists())
