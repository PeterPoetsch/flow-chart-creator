#!/usr/bin/env bash
# One-time setup of FlowSketch on a fresh Hostinger VPS (Ubuntu 22.04/24.04).
# Run as root:  bash setup-vps.sh <domain> <git-repo-url>
set -euo pipefail

DOMAIN="${1:?usage: setup-vps.sh <domain> <git-repo-url>}"
REPO="${2:?usage: setup-vps.sh <domain> <git-repo-url>}"
APP_USER=flowsketch
APP_DIR=/home/$APP_USER/app
DATA_DIR=/home/$APP_USER/data

echo "==> System packages"
apt-get update
apt-get install -y curl git nginx certbot python3-certbot-nginx ufw

echo "==> Node.js 22"
if ! node -v 2>/dev/null | grep -q '^v2[2-9]'; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
npm install -g pm2

echo "==> App user and code"
id "$APP_USER" >/dev/null 2>&1 || adduser --disabled-password --gecos "" "$APP_USER"
sudo -u "$APP_USER" mkdir -p "$DATA_DIR"
if [ ! -d "$APP_DIR/.git" ]; then
  sudo -u "$APP_USER" git clone "$REPO" "$APP_DIR"
fi

if [ ! -f "$APP_DIR/.env" ]; then
  PASSWORD="$(openssl rand -base64 18)"
  sudo -u "$APP_USER" tee "$APP_DIR/.env" >/dev/null <<ENV
HOST=127.0.0.1
PORT=3000
DATA_DIR=$DATA_DIR
APP_ORIGIN=https://$DOMAIN
ADMIN_USER=admin
ADMIN_PASSWORD=$PASSWORD
CORS_ORIGIN=
TRUST_PROXY=1
ENV
  chmod 600 "$APP_DIR/.env"
  echo "    Admin area: https://$DOMAIN/admin/  login: admin / $PASSWORD   (stored in $APP_DIR/.env)"
fi

echo "==> Build"
sudo -u "$APP_USER" bash -c "cd $APP_DIR && npm ci && npm run build"

echo "==> Start with PM2 (and on boot)"
sudo -u "$APP_USER" bash -c "cd $APP_DIR && pm2 start deploy/ecosystem.config.cjs && pm2 save"
env PATH="$PATH" pm2 startup systemd -u "$APP_USER" --hp "/home/$APP_USER"

echo "==> Nginx"
sed "s/flowsketch.example.com/$DOMAIN/" "$APP_DIR/deploy/nginx-flowsketch.conf" > /etc/nginx/sites-available/flowsketch
ln -sf /etc/nginx/sites-available/flowsketch /etc/nginx/sites-enabled/flowsketch
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

echo "==> Firewall"
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

echo "==> HTTPS (needs the domain's DNS A record pointing to this server)"
certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email --redirect || \
  echo "    Certbot failed. Fix DNS, then run: certbot --nginx -d $DOMAIN"

curl -fsS http://127.0.0.1:3000/api/health && echo "    FlowSketch is running: https://$DOMAIN"
