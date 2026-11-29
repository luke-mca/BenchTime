#!/bin/sh
# server/docker-entrypoint.sh
#
# Applies pending database migrations, then starts the server. Docker runs this
# every time the container starts; don't run it directly.
set -e

: "${DATABASE_URL:?DATABASE_URL must be set}"

# Retry while the database is still starting (e.g. a Compose cold start).
attempt=1
until node scripts/migrate.js; do
  if [ "$attempt" -ge 10 ]; then
    echo "Migrations failed after $attempt attempts; giving up." >&2
    exit 1
  fi
  echo "Database not ready (attempt $attempt); retrying in 3s..." >&2
  attempt=$((attempt + 1))
  sleep 3
done

exec "$@"
