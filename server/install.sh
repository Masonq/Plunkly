#!/bin/bash
# Last Bastion leaderboard: venv + systemd service on :8131 + nginx /api/ proxy. Writes a report to /opt/rubezh/dist/kie/lb_install.txt
set -e
D=/opt/rubezh/server; V=/opt/lastbastion; mkdir -p $V; R=/opt/rubezh/dist/kie/lb_install.txt; mkdir -p /opt/rubezh/dist/kie
exec > >(tee "$R") 2>&1
if [ -n "$BOT_TOKEN" ]; then printf "BOT_TOKEN=%s\nLB_DB=%s/lb.db\n" "$BOT_TOKEN" "$V" > $V/.env; chmod 600 $V/.env; fi
[ -f $V/.env ] || { echo "НЕТ ТОКЕНА"; exit 1; }
(python3 -m venv $V/venv || (apt-get -qq update && apt-get -qq install -y python3-venv && python3 -m venv $V/venv)) && $V/venv/bin/pip -q install fastapi uvicorn pydantic
cat > /etc/systemd/system/lastbastion-api.service <<UNIT
[Unit]
Description=Last Bastion leaderboard API
After=network.target
[Service]
WorkingDirectory=$D
EnvironmentFile=$V/.env
ExecStart=$V/venv/bin/uvicorn app:app --host 127.0.0.1 --port 8131
Restart=always
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload && systemctl enable --now lastbastion-api && systemctl restart lastbastion-api
F=$(grep -Rl "rubezh" /etc/nginx/ 2>/dev/null | grep -v "\.bak" | head -1)
echo "nginx: $F"
if [ -n "$F" ]; then
  if ! grep -q "lastbastion-api" "$F"; then
    cp "$F" /opt/lastbastion/nginx.bak
    sed -i "0,/root \/opt\/rubezh\/dist;/s//root \/opt\/rubezh\/dist;\n    location \/api\/ { proxy_pass http:\/\/127.0.0.1:8131; proxy_set_header Host \$host; } # lastbastion-api/" "$F"
    grep -q "lastbastion-api" "$F" || sed -i "0,/server_name rubezh[^;]*;/s//&\n    location \/api\/ { proxy_pass http:\/\/127.0.0.1:8131; proxy_set_header Host \$host; } # lastbastion-api/" "$F"
  fi
  if ! grep -q "lb-nocache" "$F"; then
    sed -i "0,/# lastbastion-api/s//# lastbastion-api\n    location ~* \\.html\$ { add_header Cache-Control \"no-store, no-cache, must-revalidate\" always; expires off; } # lb-nocache/" "$F"
  fi
  grep -n "lastbastion-api\|root\|server_name" "$F"
else
  echo "nginx-конфиг не найден, ищу caddy:"; grep -Rl "rubezh" /etc/caddy/ 2>/dev/null; ls /etc/nginx/sites-enabled/ /etc/nginx/conf.d/ 2>/dev/null
fi
nginx -t && systemctl reload nginx || true
echo '* * * * * root cd /opt/rubezh/server && m=$(md5sum app.py) && [ "$m" != "$(cat /opt/lastbastion/.md5 2>/dev/null)" ] && echo "$m" > /opt/lastbastion/.md5 && systemctl restart lastbastion-api' > /etc/cron.d/lastbastion-api
sleep 2; curl -s http://127.0.0.1:8131/api/ping; echo; curl -s https://rubezh.89-208-113-147.sslip.io/api/ping; echo; echo DONE
