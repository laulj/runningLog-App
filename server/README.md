# The new server

Django 5.2 on SQLite, answering in JSON under `/api/`. It stands beside the current app until the new
screens are ready, and shares nothing with it.

## Run it

With [Docker](https://docs.docker.com/get-started/get-docker/), from the top folder:

```bash
docker compose up
docker compose exec app python manage.py demo    # an account with sample runs
```

It answers at http://localhost:8000. Accounts and runs are kept in a Docker volume, also after a rebuild.

Without Docker, with Python 3.14, in this folder:

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python manage.py migrate
DEBUG=True .venv/bin/python manage.py runserver
.venv/bin/python manage.py test
```

## What it answers

Distances are whole metres and times are whole seconds. Errors look like
`{"error": "…", "fields": {"distance_m": ["…"]}}`.

| Address | What it does |
| --- | --- |
| `GET session` | Who is signed in, and the token that changes send back as `X-CSRFToken` |
| `POST login`, `logout`, `register` | Sign in with a session cookie, out, or make an account |
| `GET, POST strategies` · `PUT, DELETE strategies/1` | Deleting a strategy keeps its runs |
| `GET, POST runs` · `GET, PUT, DELETE runs/1` | A run is saved together with its laps, or not at all |
| `GET summary` | Runs, distance, time, average pace, longest run and fastest 5 km |
| `GET export.csv` | Every run as a table |

`runs` and `summary` take `?month=2026-12` and `?strategy=1`, or `?strategy=none`.

## Settings

All are optional, and read from the environment or a `.env` file: `DEBUG`, `SECRET_KEY`, `SECRET_KEY_FILE`,
`DATABASE_PATH`. On a server also set `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, `HTTPS=True` and `NUM_PROXIES`,
the number of web servers in front of the app.
