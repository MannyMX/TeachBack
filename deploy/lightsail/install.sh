#!/bin/bash
# Run interactively on a fresh Ubuntu 24.04 Lightsail instance after attaching its static IPv4.
set -euo pipefail
[[ $EUID == 0 ]] || { echo "Run as root" >&2; exit 1; }
ip=$(python3 -c 'import ipaddress,sys; ip=ipaddress.IPv4Address(sys.argv[1]); assert ip.is_global; print(ip)' "${1:?Provide the attached public IPv4 address}")
src=$(cd "$(dirname "$0")" && pwd)
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y git curl nginx python3-venv snapd
if [[ ! -x /snap/bin/certbot ]]; then snap install --classic certbot; fi
for account in tbbuild tbapp; do
    id "$account" >/dev/null 2>&1 || useradd --system --create-home --shell /usr/sbin/nologin "$account"
done
install -d -m 755 /opt/teachback/releases /var/www/teachback-acme
install -m 755 "$src/update.sh" /usr/local/sbin/teachback-update
install -d -m 700 /etc/teachback
if [[ ! -s /etc/teachback/keys ]]; then
    read -r -s -p "Sarvam key (hidden): " sarvam; echo
    read -r -s -p "Optional Groq key (hidden, Enter to skip): " groq; echo
    [[ $sarvam =~ ^[A-Za-z0-9._-]+$ && $groq =~ ^[A-Za-z0-9._-]*$ ]]
    (umask 077; printf 'SARVAM_API_KEY=%s\nGROQ_API_KEY=%s\n' "$sarvam" "$groq" >/etc/teachback/keys)
    unset sarvam groq
fi
cat >/etc/systemd/system/teachback.service <<EOF
[Unit]
Description=TeachBack classroom
After=network-online.target
[Service]
User=tbapp
WorkingDirectory=/opt/teachback/current/src
EnvironmentFile=/etc/teachback/keys
Environment=RENDER_EXTERNAL_HOSTNAME=$ip
Environment=PYTHONDONTWRITEBYTECODE=1
ExecStart=/opt/teachback/current/venv/bin/python -m gunicorn --bind 127.0.0.1:10000 --workers 1 --threads 8 --timeout 180 hosted:application
Restart=on-failure
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
[Install]
WantedBy=multi-user.target
EOF
cat >/etc/systemd/system/teachback-update.service <<'EOF'
[Unit]
Description=Test and install TeachBack updates from GitHub
After=network-online.target
[Service]
Type=oneshot
ExecStart=/usr/local/sbin/teachback-update
TimeoutStartSec=10min
EOF
cat >/etc/systemd/system/teachback-update.timer <<'EOF'
[Unit]
Description=Check TeachBack main for new revisions
[Timer]
OnBootSec=3min
OnUnitInactiveSec=5min
Unit=teachback-update.service
[Install]
WantedBy=timers.target
EOF
systemctl daemon-reload
systemctl enable teachback.service
/usr/local/sbin/teachback-update
systemctl start teachback.service
site=/etc/nginx/sites-available/teachback
cat >"$site" <<EOF
server {
    listen 80;
    server_name $ip;
    location ^~ /.well-known/acme-challenge/ { root /var/www/teachback-acme; }
    location / { return 308 https://$ip\$request_uri; }
}
EOF
ln -sfn "$site" /etc/nginx/sites-enabled/teachback
nginx -t
systemctl enable --now nginx
systemctl reload nginx
# Certbot prompts interactively on first registration.
install -d -m 755 /etc/letsencrypt/renewal-hooks/deploy
printf '%s\n' '#!/bin/sh' 'nginx -t && systemctl reload nginx' >/etc/letsencrypt/renewal-hooks/deploy/teachback
chmod 755 /etc/letsencrypt/renewal-hooks/deploy/teachback
/snap/bin/certbot certonly --preferred-profile shortlived --webroot -w /var/www/teachback-acme \
    --cert-name teachback --ip-address "$ip" --keep-until-expiring
cat >>"$site" <<EOF
server {
    listen 443 ssl;
    server_name $ip;
    ssl_certificate /etc/letsencrypt/live/teachback/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/teachback/privkey.pem;
    client_max_body_size 5m;
    location / {
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-Proto https;
        proxy_read_timeout 190s;
        proxy_pass http://127.0.0.1:10000;
    }
}
EOF
nginx -t
systemctl reload nginx
curl --fail --show-error --silent --connect-to "$ip:443:127.0.0.1:443" "https://$ip/healthz"
systemctl enable --now teachback-update.timer
systemctl list-timers --all | grep certbot
echo "Verify externally at https://$ip/"
