#!/bin/bash
# Add a free HTTPS alias alongside the IP site installed by install.sh.
set -euo pipefail
ip=54.79.115.212
name=teachback-54-79-115-212.sslip.io
site=/etc/nginx/sites-enabled/teachback-domain
webroot=/var/www/teachback-acme
cert=/etc/letsencrypt/live/teachback-domain
[[ $EUID == 0 && -d $webroot && -x /snap/bin/certbot ]] || { echo "Run on the configured TeachBack instance as root."; exit 1; }
grep -Fxq "Environment=RENDER_EXTERNAL_HOSTNAME=$ip" /etc/systemd/system/teachback.service
grep -Fq "server_name $ip;" /etc/nginx/sites-enabled/teachback
getent ahostsv4 "$name" | awk '{print $1}' | sort -u | grep -Fx "$ip" || { echo "DNS check failed"; exit 1; }
curl -fsS --max-time 10 http://127.0.0.1:10000/healthz >/dev/null
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
if [[ -e $site || -L $site ]]; then
    [[ ! -L $site ]] && grep -Fxq "# TeachBack alias $name" "$site" || exit 1
    cp "$site" "$tmp/old"
fi
rollback() {
    trap - ERR
    if [[ -f $tmp/old ]]; then cp "$tmp/old" "$site"; else rm -f "$site"; fi
    nginx -t && systemctl reload nginx
    echo "Alias activation failed. Restored previous nginx configuration." >&2
    exit 1
}
cat >"$tmp/site" <<EOF
# TeachBack alias $name
server {
    listen 80;
    server_name $name;
    location ^~ /.well-known/acme-challenge/ { root $webroot; }
    location / { return 308 https://$name\$request_uri; }
}
EOF
trap rollback ERR
install -m 644 "$tmp/site" "$site"
nginx -t
systemctl reload nginx
/snap/bin/certbot certonly --non-interactive --webroot -w "$webroot" \
    --cert-name teachback-domain -d "$name" --keep-until-expiring
cat >>"$tmp/site" <<EOF
# Forward the app's canonical origin only after an exact alias match.
map \$http_origin \$teachback_origin {
    default "";
    "https://$name" "https://$ip";
}
server {
    listen 443 ssl;
    server_name $name;
    ssl_certificate $cert/fullchain.pem;
    ssl_certificate_key $cert/privkey.pem;
    client_max_body_size 5m;
    location / {
        proxy_set_header Host $ip;
        proxy_set_header Origin \$teachback_origin;
        proxy_set_header X-Forwarded-Proto https;
        proxy_read_timeout 190s;
        proxy_pass http://127.0.0.1:10000;
    }
}
EOF
install -m 644 "$tmp/site" "$site"
nginx -t
systemctl reload nginx
check=(curl -sS --max-time 12 --resolve "$name:443:127.0.0.1")
"${check[@]}" -f "https://$name/healthz" | grep -q '"ok": true'
"${check[@]}" -f "https://$name/" | grep -i 'TeachBack' >/dev/null
# A missing session should reach the session check without calling any model.
"${check[@]}" -H "Origin: https://$name" -d '{}' "https://$name/lesson" | grep -qi 'session expired'
"${check[@]}" -H "Origin: https://example.org" -d '{}' "https://$name/lesson" | grep -qi 'public HTTPS address'
trap - ERR
echo "TeachBack checks passed at https://$name/"
