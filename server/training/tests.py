import csv
from datetime import date, timedelta
from io import StringIO

from django.core.management import call_command
from django.db import IntegrityError, transaction
from django.test import SimpleTestCase, TestCase
from django.utils import timezone

from accounts.models import User

from .models import Lap, Run, Strategy
from .units import clock, kilometres, pace


class UnitTests(SimpleTestCase):
    def test_numbers_read_the_way_runners_write_them(self):
        self.assertEqual([clock(s) for s in (0, 59, 1530, 3600, 28702)], ["0:00", "0:59", "25:30", "1:00:00", "7:58:22"])
        self.assertEqual([kilometres(m) for m in (5000, 10000, 7500, 21097, 50)], ["5", "10", "7.5", "21.097", "0.05"])

    def test_pace_is_rounded_to_the_nearest_second(self):
        self.assertEqual(pace(5000, 1530), 306)
        self.assertEqual(pace(3000, 1000), 333)
        self.assertEqual(pace(3000, 1001), 334)
        self.assertEqual(pace(2000, 601), 301)


class ApiTestCase(TestCase):
    def setUp(self):
        self.alice = User.objects.create_user("alice", password="run-far-2026")
        self.bob = User.objects.create_user("bob", password="run-fast-2026")
        self.half = self.alice.strategies.create(name="Half marathon")
        self.client.force_login(self.alice)

    def call(self, method, path, data=None):
        return getattr(self.client, method)(f"/api/{path}", data, content_type="application/json")

    def add(self, **changes):
        return self.call("post", "runs", {"date": "2026-12-23", "distance_m": 5000, "duration_s": 1530, **changes})

    def assertRefused(self, answer, field):
        self.assertEqual(answer.status_code, 400, answer.content)
        self.assertIn(field, answer.json()["fields"])


class RunTests(ApiTestCase):
    def test_a_run_comes_back_as_it_was_sent(self):
        added = self.add(strategy=self.half.id, laps=[312, 308, 306, 304, 300], note="Windy")
        self.assertEqual(added.status_code, 201)
        expected = {
            "id": added.json()["id"],
            "date": "2026-12-23",
            "strategy": self.half.id,
            "distance_m": 5000,
            "duration_s": 1530,
            "pace_s": 306,
            "laps": [312, 308, 306, 304, 300],
            "note": "Windy",
        }
        self.assertEqual(added.json(), expected)
        self.assertEqual(self.call("get", f"runs/{expected['id']}").json(), expected)
        self.assertEqual(self.call("get", "runs").json(), {"runs": [expected]})

    def test_strategy_laps_and_note_are_optional(self):
        run = self.add().json()
        self.assertEqual((run["strategy"], run["laps"], run["note"]), (None, [], ""))

    def test_several_runs_on_one_day_newest_first(self):
        first, second = self.add().json()["id"], self.add().json()["id"]
        older = self.add(date="2026-12-01").json()["id"]
        self.assertEqual([run["id"] for run in self.call("get", "runs").json()["runs"]], [second, first, older])

    def test_changing_a_run_replaces_its_laps(self):
        run = self.add(laps=[500, 510]).json()
        changed = self.call("put", f"runs/{run['id']}", {**run, "distance_m": 6000, "duration_s": 1800, "laps": [600]})
        self.assertEqual(changed.status_code, 200)
        self.assertEqual((changed.json()["distance_m"], changed.json()["laps"]), (6000, [600]))
        self.assertEqual(Lap.objects.count(), 1)

    def test_a_refused_change_leaves_the_run_as_it_was(self):
        run = self.add(laps=[500, 510]).json()
        self.assertRefused(self.call("put", f"runs/{run['id']}", {**run, "distance_m": 0}), "distance_m")
        self.assertRefused(self.call("put", f"runs/{run['id']}", {**run, "laps": [1531]}), "laps")
        self.assertEqual(self.call("get", f"runs/{run['id']}").json(), run)

    def test_deleting_a_run_takes_its_laps_with_it(self):
        run = self.add(laps=[500, 510]).json()
        self.assertEqual(self.call("delete", f"runs/{run['id']}").status_code, 204)
        self.assertEqual((Run.objects.count(), Lap.objects.count()), (0, 0))

    def test_what_is_refused(self):
        theirs = self.bob.strategies.create(name="Secret plan")
        for field, value in [
            ("date", ""),
            ("date", "23/12/2026"),
            ("date", 20261223),
            ("date", (timezone.now().date() + timedelta(days=2)).isoformat()),
            ("distance_m", None),
            ("distance_m", 0),
            ("distance_m", -5),
            ("distance_m", 5.5),
            ("distance_m", 10**30),
            ("duration_s", 0),
            ("duration_s", "25:30"),
            ("strategy", theirs.id),
            ("strategy", 10**30),
            ("strategy", "x"),
            ("laps", [1000, 531]),
            ("laps", [300, 0]),
            ("laps", [True]),
            ("laps", ["300"]),
            ("laps", {"1": 300}),
            ("laps", [1] * 501),
            ("note", "x" * 2001),
        ]:
            with self.subTest(field=field, value=str(value)[:40]):
                self.assertRefused(self.add(**{field: value}), field)
        self.assertEqual(Run.objects.count(), 0)

    def test_laps_may_add_up_to_the_run_exactly(self):
        self.assertEqual(self.add(laps=[1000, 530]).status_code, 201)

    def test_tomorrow_here_is_today_somewhere(self):
        tomorrow = timezone.now().date() + timedelta(days=1)
        self.assertEqual(self.add(date=tomorrow.isoformat()).status_code, 201)

    def test_filters(self):
        december = self.add(strategy=self.half.id).json()["id"]
        november = self.add(date="2026-11-30").json()["id"]
        for query, expected in [
            ("month=2026-12", [december]),
            ("month=2026-11", [november]),
            (f"strategy={self.half.id}", [december]),
            ("strategy=none", [november]),
            (f"strategy={self.half.id}&month=2026-11", []),
        ]:
            with self.subTest(query=query):
                self.assertEqual([run["id"] for run in self.call("get", f"runs?{query}").json()["runs"]], expected)
        self.assertRefused(self.call("get", "runs?month=December"), "month")
        self.assertRefused(self.call("get", "runs?strategy=x"), "strategy")

    def test_the_database_holds_the_rules_too(self):
        run = Run.objects.create(user=self.alice, run_date=date(2026, 12, 23), distance_m=5000, duration_s=1530)
        run.laps.create(position=1, duration_s=300)
        for broken in (
            lambda: Run.objects.filter(pk=run.pk).update(distance_m=0),
            lambda: Run.objects.filter(pk=run.pk).update(duration_s=0),
            lambda: run.laps.create(position=1, duration_s=300),
            lambda: run.laps.create(position=2, duration_s=0),
            lambda: self.alice.strategies.create(name="HALF marathon"),
        ):
            with self.assertRaises(IntegrityError), transaction.atomic():
                broken()


class StrategyTests(ApiTestCase):
    def test_a_name_may_have_spaces(self):
        added = self.call("post", "strategies", {"name": " 5k speed ", "description": "Thursdays"})
        self.assertEqual(added.status_code, 201)
        self.assertEqual((added.json()["name"], added.json()["description"]), ("5k speed", "Thursdays"))
        self.assertEqual(
            [one["name"] for one in self.call("get", "strategies").json()["strategies"]], ["Half marathon", "5k speed"]
        )

    def test_a_name_is_used_once_by_each_person(self):
        self.assertRefused(self.call("post", "strategies", {"name": "HALF MARATHON"}), "name")
        self.assertRefused(self.call("post", "strategies", {"name": "  "}), "name")
        self.client.force_login(self.bob)
        self.assertEqual(self.call("post", "strategies", {"name": "Half marathon"}).status_code, 201)

    def test_rename(self):
        path = f"strategies/{self.half.id}"
        self.assertEqual(self.call("put", path, {"name": "half MARATHON"}).json()["name"], "half MARATHON")

    def test_deleting_a_strategy_keeps_its_runs(self):
        run = self.add(strategy=self.half.id).json()["id"]
        self.assertEqual(self.call("delete", f"strategies/{self.half.id}").status_code, 204)
        self.assertIsNone(self.call("get", f"runs/{run}").json()["strategy"])


class SummaryTests(ApiTestCase):
    def test_totals(self):
        self.add(strategy=self.half.id, distance_m=15000, duration_s=5040)
        fast = self.add(duration_s=1483).json()
        self.add(duration_s=1530)
        self.add(date="2026-11-30", duration_s=1400)
        found = self.call("get", "summary?month=2026-12").json()
        self.assertEqual((found["runs"], found["distance_m"], found["duration_s"]), (3, 25000, 8053))
        self.assertEqual(found["pace_s"], 322)
        self.assertEqual(found["longest"]["distance_m"], 15000)
        self.assertEqual(found["fastest_5k"], fast)
        self.assertEqual(self.call("get", f"summary?strategy={self.half.id}").json()["fastest_5k"], None)

    def test_nothing_to_add_up(self):
        nothing = {"runs": 0, "distance_m": 0, "duration_s": 0, "pace_s": None, "longest": None, "fastest_5k": None}
        self.assertEqual(self.call("get", "summary").json(), nothing)


class ExportTests(ApiTestCase):
    def test_every_run_as_a_table(self):
        self.add(strategy=self.half.id, laps=[312, 308], note='Windy, "very" 風')
        self.client.force_login(self.bob)
        self.add(note="Not hers")
        self.client.force_login(self.alice)
        answer = self.client.get("/api/export.csv")
        self.assertIn("runs.csv", answer["Content-Disposition"])
        rows = list(csv.DictReader(StringIO(answer.content.decode("utf-8-sig"))))
        self.assertEqual(
            rows,
            [
                {
                    "date": "2026-12-23",
                    "strategy": "Half marathon",
                    "distance_km": "5",
                    "time": "25:30",
                    "pace_per_km": "5:06",
                    "laps": "5:12 5:08",
                    "note": 'Windy, "very" 風',
                }
            ],
        )


class OwnershipTests(ApiTestCase):
    """What belongs to someone else can't be read, changed or even noticed."""

    def setUp(self):
        super().setUp()
        self.run_id = self.add(strategy=self.half.id, laps=[300]).json()["id"]

    def test_bob_cannot_reach_what_is_alices(self):
        self.client.force_login(self.bob)
        good = {"date": "2026-12-23", "distance_m": 1, "duration_s": 1, "name": "Mine now"}
        for path in (f"runs/{self.run_id}", f"strategies/{self.half.id}"):
            for method in ("get", "put", "delete"):
                with self.subTest(path=path, method=method):
                    self.assertIn(self.call(method, path, good).status_code, (404, 405))
        self.assertEqual(self.call("get", "runs").json(), {"runs": []})
        self.assertEqual(self.call("get", f"runs?strategy={self.half.id}").json(), {"runs": []})
        self.assertEqual(self.call("get", "strategies").json(), {"strategies": []})
        self.assertEqual(self.call("get", "summary").json()["runs"], 0)
        self.assertEqual(len(self.client.get("/api/export.csv").content.splitlines()), 1)
        self.assertEqual(Run.objects.get().distance_m, 5000)
        self.assertEqual(Strategy.objects.get().name, "Half marathon")

    def test_visitors_are_asked_to_sign_in(self):
        self.client.logout()
        for path in ("runs", f"runs/{self.run_id}", "strategies", f"strategies/{self.half.id}", "summary", "export.csv"):
            for method in ("get", "post", "put", "delete"):
                with self.subTest(path=path, method=method):
                    self.assertEqual(self.call(method, path, {}).status_code, 401)


class DemoTests(TestCase):
    def test_the_demo_can_be_made_again(self):
        for password in ("first-one-1", "second-one-2"):
            shown = StringIO()
            call_command("demo", password=password, stdout=shown)
            self.assertIn(password, shown.getvalue())
        self.assertTrue(self.client.login(username="demo", password="second-one-2"))
        runs = self.client.get("/api/runs").json()["runs"]
        self.assertEqual(len(runs), 15)
        self.assertTrue(all(sum(run["laps"]) <= run["duration_s"] for run in runs))
