#!/usr/bin/env bash
# Нечистые дни — static deploy. Usage (root): curl -fsSL https://raw.githubusercontent.com/Masonq/Plunkly/nechisto/deploy/setup.sh | bash
set -uo pipefail
APP=/opt/nechisto; BR=nechisto; DOMAIN=nechisto.89-208-113-147.sslip.io; EMAIL=maxsim_kolesnikov@icloud.com
REP=/var/www/nechisto-status; mkdir -p $REP; LOG=$REP/status.txt; : > $LOG
say(){ echo "[$(date -u +%H:%M:%S)] $*" | tee -a $LOG; }
run(){ say "\$ $*"; "$@" >>$LOG 2>&1; local c=$?; [ $c -ne 0 ] && say "  -> exit $c"; return $c; }
export DEBIAN_FRONTEND=noninteractive
command -v nginx >/dev/null && command -v certbot >/dev/null && command -v git >/dev/null || { run apt-get update -y; run apt-get install -y git nginx certbot python3-certbot-nginx; }
if [ -d $APP/.git ]; then run git -C $APP fetch --depth 1 origin $BR; run git -C $APP reset --hard origin/$BR; else run git clone --depth 1 -b $BR https://github.com/Masonq/Plunkly.git $APP; fi
say "version $(git -C $APP rev-parse --short HEAD)"
if [ ! -f /etc/nginx/sites-available/nechisto ]; then
cat > /etc/nginx/sites-available/nechisto <<NG
server {
  listen 80;
  server_name $DOMAIN;
  root $APP/dist;
  index index.html;
  gzip on; gzip_types text/css application/javascript application/json image/svg+xml;
  location = /status.txt { alias $REP/status.txt; add_header Cache-Control "no-store"; }
  location = /index.html { add_header Cache-Control "no-store, must-revalidate"; }
  location = / { try_files /index.html =404; add_header Cache-Control "no-store, must-revalidate"; }
  location /assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; }
  location /art/ { add_header Cache-Control "public, max-age=604800"; }
  location / { try_files \$uri /index.html; }
}
NG
fi
ln -sf /etc/nginx/sites-available/nechisto /etc/nginx/sites-enabled/nechisto
run nginx -t && run systemctl reload nginx
[ -f /etc/letsencrypt/live/$DOMAIN/fullchain.pem ] || { run certbot --nginx -d $DOMAIN --non-interactive --agree-tos -m $EMAIL --redirect; }
run systemctl reload nginx
# auto-update every minute
cat > /usr/local/bin/nechisto-pull <<'PULL'
#!/usr/bin/env bash
cd /opt/nechisto || exit 0
git fetch -q --depth 1 origin nechisto || exit 0
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/nechisto)" ] && exit 0
git reset -q --hard origin/nechisto
echo "[$(date -u +%FT%TZ)] updated to $(git rev-parse --short HEAD)" >> /var/www/nechisto-status/status.txt
PULL
chmod +x /usr/local/bin/nechisto-pull
echo "* * * * * root /usr/local/bin/nechisto-pull" > /etc/cron.d/nechisto
sleep 2
say "https: $(curl -s -o /dev/null -w '%{http_code}' -m 10 https://$DOMAIN/)"
say "index cache: $(curl -sI -m 10 https://$DOMAIN/ | tr -d '\r' | grep -i '^cache-control')"
say "done. Open: https://$DOMAIN"
echo; echo "ГОТОВО: https://$DOMAIN"
