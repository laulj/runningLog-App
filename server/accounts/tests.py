import os
import tempfile
from pathlib import Path
from unittest import mock

from django.core.cache import cache
from django.core.exceptions import ImproperlyConfigured
from django.test import Client, SimpleTestCase, TestCase, override_settings

from config.env import env_bool, secret_key

from .models import User

PASSWORD = "run-far-2026"


class AccountTests(TestCase):
    def setUp(self):
        cache.clear()  # wrong tries are counted there
        self.user = User.objects.create_user("alice", password=PASSWORD)

    def send(self, path, data=None, **extra):
        return self.client.post(f"/api/{path}", data or {}, content_type="application/json", **extra)

    def sign_in(self, username="alice", password=PASSWORD, **extra):
        return self.send("login", {"username": username, "password": password}, **extra)

    def signed_in_as(self):
        user = self.client.get("/api/session").json()["user"]
        return user and user["username"]

    def test_sign_in_and_out(self):
        self.assertIsNone(self.signed_in_as())
        self.assertEqual(self.sign_in("Alice").status_code, 200)
        self.assertEqual(self.signed_in_as(), "alice")
        self.assertEqual(self.send("logout").status_code, 204)
        self.assertIsNone(self.signed_in_as())

    def test_opening_the_address_does_not_sign_out(self):
        self.sign_in()
        self.assertEqual(self.client.get("/api/logout").status_code, 405)
        self.assertEqual(self.signed_in_as(), "alice")

    def test_scripts_cannot_read_the_session_cookie(self):
        self.sign_in()
        self.assertTrue(self.client.cookies["sessionid"]["httponly"])

    def test_refusals_do_not_say_which_part_was_wrong(self):
        self.assertEqual(self.sign_in(password="wrong").content, self.sign_in("nobody").content)

    def test_wrong_tries_are_limited_for_each_address(self):
        for _ in range(10):
            self.assertEqual(self.sign_in(password="wrong").status_code, 400)
        self.assertEqual(self.sign_in().status_code, 429)
        # A made-up address doesn't help, and other people are not shut out
        self.assertEqual(self.sign_in(headers={"X-Forwarded-For": "203.0.113.9"}).status_code, 429)
        self.assertEqual(self.sign_in(REMOTE_ADDR="198.51.100.7").status_code, 200)

    @override_settings(NUM_PROXIES=1)
    def test_behind_a_web_server_the_visitors_address_counts(self):
        for _ in range(10):
            self.sign_in(password="wrong", headers={"X-Forwarded-For": "made up, 203.0.113.9"})
        self.assertEqual(self.sign_in(headers={"X-Forwarded-For": "other, 203.0.113.9"}).status_code, 429)
        self.assertEqual(self.sign_in(headers={"X-Forwarded-For": "203.0.113.10"}).status_code, 200)

    def test_register_signs_in(self):
        answer = self.send(
            "register", {"username": "Newcomer", "password1": "swift-hill-9", "password2": "swift-hill-9"}
        )
        self.assertEqual(answer.status_code, 201)
        self.assertEqual(self.signed_in_as(), "newcomer")
        self.assertTrue(User.objects.get(username="newcomer").check_password("swift-hill-9"))

    def test_register_refuses(self):
        good = {"username": "newcomer", "password1": "swift-hill-9", "password2": "swift-hill-9"}
        for field, change in [
            ("username", {"username": "ALICE"}),
            ("username", {"username": "two words"}),
            ("email", {"email": "nope"}),
            ("password2", {"password2": "different-9"}),
            ("password2", {"password1": "12345678", "password2": "12345678"}),
        ]:
            with self.subTest(change=change):
                answer = self.send("register", {**good, **change})
                self.assertEqual(answer.status_code, 400)
                self.assertIn(field, answer.json()["fields"])
        self.assertEqual(User.objects.count(), 1)

    def test_only_json_objects_with_plain_values_are_read(self):
        for body in ("nope", "[]", '{"username": {}}', '{"username": true}', r'{"username": "\ud800"}'):
            with self.subTest(body=body):
                answer = self.client.post("/api/login", body, content_type="application/json")
                self.assertEqual(answer.status_code, 400)

    def test_changes_need_the_token_from_the_session(self):
        strict = Client(enforce_csrf_checks=True)
        strict.force_login(self.user)
        refused = strict.post("/api/logout")
        self.assertEqual(refused.status_code, 403)
        self.assertIn("Reload", refused.json()["error"])
        token = strict.get("/api/session").cookies["csrftoken"].value
        self.assertEqual(strict.post("/api/logout", headers={"X-CSRFToken": token}).status_code, 204)

    def test_the_screens_are_handed_out(self):
        with tempfile.TemporaryDirectory() as folder, override_settings(WEB_BUILD=Path(folder)):
            self.assertContains(self.client.get("/"), "not built", status_code=503)
            (Path(folder) / "index.html").write_text("<title>Running Log</title>")
            for path, status in [("/", 200), ("/runs/7", 200), ("/charts", 200), ("/nope", 404)]:
                with self.subTest(path=path):
                    self.assertContains(self.client.get(path), "<title>Running Log", status_code=status)

    def test_unknown_addresses_answer_in_json(self):
        self.assertEqual(self.client.get("/api/nope").json(), {"error": "Not found.", "fields": {}})


class EnvironmentTests(SimpleTestCase):
    def test_the_text_false_is_false(self):
        for text, expected in [("False", False), ("0", False), ("True", True), ("yes", True), ("", True)]:
            with self.subTest(text=text), mock.patch.dict(os.environ, {"FLAG": text}):
                self.assertIs(env_bool("FLAG", default=True), expected)
        with mock.patch.dict(os.environ, {"FLAG": "maybe"}), self.assertRaises(ImproperlyConfigured):
            env_bool("FLAG")

    def test_the_secret_key_is_made_once_and_kept_private(self):
        with tempfile.TemporaryDirectory() as folder, mock.patch.dict(os.environ, {"SECRET_KEY": ""}):
            path = Path(folder) / "key"
            key = secret_key(path)
            self.assertGreater(len(key), 50)
            self.assertEqual(secret_key(path), key)
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            path.write_text("")
            with self.assertRaises(ImproperlyConfigured):
                secret_key(path)
            with mock.patch.dict(os.environ, {"SECRET_KEY": "from the environment"}):
                self.assertEqual(secret_key(path), "from the environment")
