#!/usr/bin/env bash
# =============================================================
# One-time setup of ShopEase on a fresh Ubuntu 24.04 EC2 instance
# Usage (on the EC2 instance):
#   curl -fsSL https://raw.githubusercontent.com/<YOUR-USER>/shopease/main/deploy/ec2-setup.sh | bash -s <YOUR-USER>
# or:  bash ec2-setup.sh <github-username>
# =============================================================
set -e
GITHUB_USER="${1:?give your GitHub username as the first argument}"

echo ">>> Installing Node.js 24, git and nginx"
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt-get install -y nodejs git nginx
sudo npm install -g pm2

echo ">>> Cloning the project"
cd ~
[ -d shopease ] || git clone "https://github.com/${GITHUB_USER}/shopease.git"
cd shopease
npm ci
npm run build

echo ">>> Starting the app with pm2 (restarts automatically on reboot)"
pm2 start dist/server.js --name shopease || pm2 restart shopease
pm2 save
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u "$USER" --hp "$HOME"

echo ">>> Configuring nginx as reverse proxy on port 80"
sudo cp deploy/nginx-shopease.conf /etc/nginx/sites-available/shopease
sudo ln -sf /etc/nginx/sites-available/shopease /etc/nginx/sites-enabled/shopease
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl restart nginx

IP=$(curl -s http://checkip.amazonaws.com || echo "<public-ip>")
echo ""
echo "======================================================"
echo " ShopEase is live at:  http://${IP}"
echo " SOLID proof page:     http://${IP}/solid.html"
echo "======================================================"
