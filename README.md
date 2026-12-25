# Running Log

Keep the distance, time and laps of every run, and watch your pace improve.

- **Home:** each month as a calendar, with total distance, time and average pace.
- **Runs:** every run with its laps, to add, change and delete. Time is typed as 25:30.
- **Charts:** the latest distances, and laps lined up by position so that sessions can be compared.
- **Strategies:** a name for each way you train, to look at one or all of them.
- **Your data:** all your runs as a CSV file at any time.

It works on a phone, in light and dark, and by keyboard. It started as the final project for CS50’s
Introduction to Computer Science.

## Run it

You need [Docker](https://docs.docker.com/get-started/get-docker/).

```bash
git clone https://github.com/laulj/runningLog-App.git
cd runningLog-App
docker compose up
```

Then open http://localhost:8000 and create an account. To look around with sample runs first, make the demo
account, which prints its password:

```bash
docker compose exec app python manage.py demo
```

| To | Run |
| --- | --- |
| Update | `git pull && docker compose up --build` |
| Back up the data into `./backup` | `docker compose stop && docker compose cp app:/data ./backup && docker compose start` |
| Make an account for `/admin/` | `docker compose exec app python manage.py createsuperuser` |

Accounts and runs are kept in a Docker volume, so they survive an update. `docker compose down --volumes`
erases them.

## How it is built

One Django program answers for both the screens and the data, and keeps everything in one SQLite file.

| Part | What it is |
| --- | --- |
| `server/accounts/` | Accounts, and signing in with a session cookie |
| `server/training/` | Strategies, runs with their laps, totals and the CSV file |
| `server/config/` | Settings, and what every address under `/api/` shares |
| `web/src/pages/`, `web/src/parts/` | The screens, in React and TypeScript, built with Vite |
| `web/src/kit/` | Components and look, copied from two private design repositories ([more](web/src/kit/README.md)) |

Why it is built this way: [docs/decisions.md](docs/decisions.md).

## Work on it

You need Python 3.14 and Node 24.

```bash
cd server
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python manage.py migrate
DEBUG=True .venv/bin/python manage.py runserver
```

In a second terminal, start the screens, which reload as you edit them:

```bash
cd web
npm ci
npm run dev             # http://localhost:5173
```

`npm run build` puts the screens where Django serves them itself, at http://localhost:8000.

## Tests

```bash
cd server && .venv/bin/python manage.py test

cd web
npm test                # dates, times and distances
npm run build           # checks the types too
E2E_PYTHON=../server/.venv/bin/python npm run e2e    # the whole app in Chrome, on a computer and a phone
```

The browser tests need a build first, and use a database of their own. GitHub runs all of this on every
pull request.

## The API

Distances are whole metres and times are whole seconds. Errors look like
`{"error": "…", "fields": {"distance_m": ["…"]}}`. All addresses start with `/api/`.

| Address | What it does |
| --- | --- |
| `GET session` | Who is signed in, and the token that changes send back as `X-CSRFToken` |
| `POST login`, `logout`, `register` | Sign in, sign out, or make an account |
| `GET, POST strategies` · `PUT, DELETE strategies/1` | Deleting a strategy keeps its runs |
| `GET, POST runs` · `GET, PUT, DELETE runs/1` | A run is saved together with its laps, or not at all |
| `GET summary` | Runs, distance, time, average pace, longest run and fastest 5 km |
| `GET export.csv` | Every run as a table |

`runs` and `summary` take `?month=2026-12` and `?strategy=1`, or `?strategy=none`.

## Settings

All are optional, and read from the environment or a `.env` file in `server/`: `DEBUG`, `SECRET_KEY`,
`SECRET_KEY_FILE`, `DATABASE_PATH`. On a server with a public address also set `ALLOWED_HOSTS`,
`CSRF_TRUSTED_ORIGINS`, `HTTPS=True` and `NUM_PROXIES`, the number of web servers in front of the app.

## License

See [LICENSE](LICENSE).
