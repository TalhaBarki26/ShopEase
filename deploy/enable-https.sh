#!/usr/bin/env bash
# =============================================================
# Turn on HTTPS for ShopEase on the EC2 instance, using a free
# Let's Encrypt certificate issued for the server's public IP.
#
# Before running: open port 443 (HTTPS) in the instance's security group.
# Usage (on the EC2 instance):   bash ~/shopease/deploy/enable-https.sh
#
# Notes
#  - Let's Encrypt certificates for an IP address are valid for 6 days;
#    certbot renews them automatically and nginx is reloaded after each renewal.
#  - The certificate is tied to the IP. If the instance is stopped and started
#    the public IP changes: run this script again.
#  - Running this script accepts the Let's Encrypt Subscriber Agreement.
# =============================================================
set -e

IP="${1:-$(curl -s http://checkip.amazonaws.com)}"
[ -n "$IP" ] || { echo "Could not find the public IP - give it as the first argument"; exit 1; }
WEBROOT=/var/www/letsencrypt
SITE=/etc/nginx/sites-available/shopease
echo ">>> Public IP: $IP"

echo ">>> Installing certbot (snap version, needs 5.4 or newer for IP certificates)"
sudo apt-get remove -y certbot >/dev/null 2>&1 || true
sudo snap install --classic certbot >/dev/null 2>&1 || sudo snap refresh certbot
sudo ln -sf /snap/bin/certbot /usr/bin/certbot
certbot --version

echo ">>> Step 1: let nginx answer the Let's Encrypt check on port 80"
sudo mkdir -p "$WEBROOT"
sudo tee "$SITE" >/dev/null <<EOF
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;

    location /.well-known/acme-challenge/ { root $WEBROOT; }

    location / {
        proxy_pass         http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header   Host \$host;
        proxy_set_header   X-Real-IP \$remote_addr;
        proxy_set_header   X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto \$scheme;
    }
}
EOF
sudo nginx -t && sudo systemctl reload nginx

echo ">>> Step 2: request the certificate for $IP"
sudo certbot certonly --non-interactive --agree-tos --register-unsafely-without-email \
    --preferred-profile shortlived \
    --webroot --webroot-path "$WEBROOT" \
    --ip-address "$IP"

echo ">>> Step 3: reload nginx automatically after every renewal"
sudo mkdir -p /etc/letsencrypt/renewal-hooks/deploy
printf '#!/bin/sh\nsystemctl reload nginx\n' | sudo tee /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh >/dev/null
sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh

echo ">>> Step 4: serve the site on port 443 (HTTPS); port 80 keeps working too"
CERT_DIR=$(sudo sh -c "ls -d /etc/letsencrypt/live/${IP}*" | tail -n 1)
echo "    certificate folder: $CERT_DIR"
sudo tee -a "$SITE" >/dev/null <<EOF

server {
    listen 443 ssl default_server;
    listen [::]:443 ssl default_server;
    server_name _;

    ssl_certificate     $CERT_DIR/fullchain.pem;
    ssl_certificate_key $CERT_DIR/privkey.pem;
    ssl_protocols       TLSv1.2 TLSv1.3;

    location / {
        proxy_pass         http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header   Host \$host;
        proxy_set_header   X-Real-IP \$remote_addr;
        proxy_set_header   X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto \$scheme;
    }
}
EOF
sudo nginx -t && sudo systemctl reload nginx

echo ">>> Checking automatic renewal"
sudo certbot renew --dry-run || echo "(dry run failed - check 'sudo certbot renew --dry-run')"

echo ""
echo "======================================================"
echo " ShopEase is live at:  https://${IP}"
echo " SOLID proof page:     https://${IP}/solid.html"
echo " (http://${IP} still works as well)"
echo "======================================================"
