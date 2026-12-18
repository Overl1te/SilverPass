#!/usr/bin/env bash
set -Eeuo pipefail

root=/var/www/u3717667/data/site-deployment
webroot=/var/www/u3717667/data/www/silverpass.site
php=/opt/php/8.4/bin/php
revision=${1:?Missing revision}
run_id=${2:?Missing run ID}
[[ "$revision" =~ ^[0-9a-f]{40}$ ]]
[[ "$run_id" =~ ^[0-9]+-[0-9]+$ ]]
archive="$root/incoming/$revision.tar.gz"
release="$root/releases/$revision-$run_id"
shared="$root/shared"

exec 9>"$root/deploy.lock"
flock -n 9 || { echo 'Another deployment is running' >&2; exit 1; }
test -f "$archive"
test ! -e "$release" || { echo 'Revision already deployed' >&2; exit 1; }
if [ -L "$webroot" ] && [ "$(readlink "$webroot")" != "$root/current/public" ]; then
  echo 'Unexpected document root symlink; leaving it unchanged' >&2
  exit 1
fi
if [ -d "$webroot" ] && [ ! -L "$webroot" ]; then
  test ! -e "$root/original-site" || { echo 'Original site backup already exists' >&2; exit 1; }
fi
mkdir -p "$release" "$shared/storage/app/public" "$shared/storage/app/private" \
  "$shared/storage/framework/cache/data" "$shared/storage/framework/cache/locks" \
  "$shared/storage/framework/sessions" "$shared/storage/framework/views" "$shared/storage/logs" "$shared/backups"
tar -xzf "$archive" -C "$release" --no-same-owner
test -f "$release/artisan" && test -f "$release/public/build/manifest.json"

if [ ! -f "$shared/.env" ]; then
  cp "$release/.env.example" "$shared/.env"
  chmod 600 "$shared/.env"
  sed -i 's/^APP_ENV=.*/APP_ENV=production/; s/^APP_DEBUG=.*/APP_DEBUG=false/; s|^APP_URL=.*|APP_URL=https:\/\/silverpass.site|' "$shared/.env"
  printf '\nDB_DATABASE=%s/database.sqlite\n' "$shared" >> "$shared/.env"
fi

rm -rf "$release/storage"
ln -s "$shared/storage" "$release/storage"
ln -s "$shared/.env" "$release/.env"
ln -s "$shared/storage/app/public" "$release/public/storage"
mkdir -p "$release/bootstrap/cache"
cd "$release"
if grep -q '^APP_KEY=$' "$shared/.env"; then
  "$php" artisan key:generate --force --no-interaction
fi

if [ ! -f "$shared/database.sqlite" ]; then
  touch "$shared/database.sqlite"
  touch "$shared/initial-seed-pending"
else
  backup="$shared/backups/database-$(date -u +%Y%m%d-%H%M%S)-${revision:0:8}.sqlite"
  "$php" -r '$source = new SQLite3($argv[1], SQLITE3_OPEN_READONLY); $target = new SQLite3($argv[2]); if (!$source->backup($target)) { exit(1); }' "$shared/database.sqlite" "$backup"
fi
"$php" artisan package:discover --no-interaction
"$php" artisan migrate --force --no-interaction
if [ -f "$shared/initial-seed-pending" ]; then
  "$php" artisan db:seed --force --no-interaction
  rm "$shared/initial-seed-pending"
fi

previous_release=$(readlink "$root/current" || true)
next_link="$root/current-$run_id"
ln -s "$release" "$next_link"
mv -Tf "$next_link" "$root/current"
if [ -d "$webroot" ] && [ ! -L "$webroot" ]; then
  backup_dir="$root/original-site"
  test ! -e "$backup_dir"
  mv "$webroot" "$backup_dir"
fi
if [ ! -L "$webroot" ]; then
  ln -s "$root/current/public" "$webroot"
fi
if ! curl -fsS --max-time 20 -o /dev/null https://silverpass.site/; then
  if [ -n "$previous_release" ]; then
    ln -s "$previous_release" "$next_link"
    mv -Tf "$next_link" "$root/current"
  elif [ -d "$root/original-site" ]; then
    rm "$webroot" "$root/current"
    mv "$root/original-site" "$webroot"
  fi
  echo 'Site health check failed; previous site restored' >&2
  exit 1
fi
rm -f "$archive" "$root/incoming/$revision.sh"
echo "Deployed $revision"
