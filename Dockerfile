# The screens, built with Vite
FROM node:24-slim AS web
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

# What runs: no JavaScript tools
FROM python:3.14-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    DATABASE_PATH=/data/db.sqlite3 \
    SECRET_KEY_FILE=/data/secret_key

WORKDIR /app

COPY server/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt \
    && useradd --system --create-home app \
    && install -d -o app -g app /data

COPY server/ ./
COPY --from=web /app/server/web_build ./web_build
# The key is only for this command: the real one is made when the app first starts
RUN SECRET_KEY=build-only python manage.py collectstatic --noinput

# The app can write to /data and nowhere else
USER app
EXPOSE 8000
# One process, so that every request sees the same count of wrong sign-ins
CMD ["sh", "-c", "python manage.py migrate --noinput && exec gunicorn config.wsgi --bind 0.0.0.0:8000 --workers 1 --threads 4"]
