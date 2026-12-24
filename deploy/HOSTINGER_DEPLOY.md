# Hostinger VPS Deployment Guide — BlockOps: Voxel Warfare

This guide walks through deploying **BlockOps: Voxel Warfare** on an Ubuntu/Debian Hostinger VPS with a custom domain (`YOUR_DOMAIN.com`), Node.js 22, PM2, Nginx, and free Let's Encrypt HTTPS/WSS.

---

## 1. DNS Setup on Hostinger

In your Hostinger **hPanel → Domains → DNS / Nameservers**:

| Type | Name | Points to | TTL |
|------|------|-----------|-----|
| `A` | `@` | `<YOUR_VPS_IPv4>` | `300` |
| `A` | `www` | `<YOUR_VPS_IPv4>` | `300` |
| `AAAA` | `@` | `<YOUR_VPS_IPv6>` *(optional)* | `300` |
| `AAAA` | `www` | `<YOUR_VPS_IPv6>` *(optional)* | `300` |

Wait 2–10 minutes for DNS propagation before running Certbot.

---

## 2. Install Node.js 22, PM2, Nginx & Certbot on the VPS

SSH into your Hostinger VPS:

```bash
ssh root@<YOUR_VPS_IPv4>
```

Install dependencies:

```bash
apt update && apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs nginx certbot python3-certbot-nginx ufw

npm install -g pm2
node -v   # should be v22.x
```

Configure the firewall:

```bash
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw enable
```

---

## 3. Upload & Build the Application

Create the app directory and upload/clone the repository:

```bash
mkdir -p /var/www/blockops
cd /var/www/blockops
# Either git clone <YOUR_REPO_URL> .
# OR upload from your local PC using scp / FileZilla
```

Create `.env` from `.env.example` and replace `YOUR_DOMAIN.com`:

```bash
cp .env.example .env
nano .env
```

Example `.env`:

```env
NODE_ENV="production"
PORT="3000"
TRUST_PROXY="true"
APP_URL="https://YOUR_DOMAIN.com"
ALLOWED_ORIGINS="https://YOUR_DOMAIN.com,https://www.YOUR_DOMAIN.com"
```

Install dependencies and build both the frontend (`dist/`) and backend (`dist-server/server.js`):

```bash
npm ci
npm run build
npm run build:server
```

Start with PM2 and enable startup on reboot:

```bash
pm2 start ecosystem.config.cjs --env production
pm2 save
pm2 startup
```

Verify the Node server is healthy locally:

```bash
curl -s http://127.0.0.1:3000/api/health
# Expected: {"ok":true,"rooms":0,"mode":"blockops-host"}
```

---

## 4. Configure Nginx & HTTPS (Certbot)

Copy `deploy/nginx.conf` and replace `YOUR_DOMAIN.com` with your actual domain:

```bash
cp deploy/nginx.conf /etc/nginx/sites-available/blockops
sed -i 's/YOUR_DOMAIN.com/example.com/g' /etc/nginx/sites-available/blockops
ln -s /etc/nginx/sites-available/blockops /etc/nginx/sites-enabled/blockops
rm -f /etc/nginx/sites-enabled/default
```

> **Note:** If SSL certificates don't exist yet, temporarily run Certbot first so `/etc/letsencrypt/live/YOUR_DOMAIN.com/` is created, or comment out the `443` server block, run `certbot --nginx -d YOUR_DOMAIN.com -d www.YOUR_DOMAIN.com`, and then restore `deploy/nginx.conf`.

Recommended first-time SSL issuance:

```bash
# 1. Obtain cert using standalone/nginx plugin before enabling SSL lines, or:
systemctl stop nginx
certbot certonly --standalone -d YOUR_DOMAIN.com -d www.YOUR_DOMAIN.com
systemctl start nginx

# 2. Test & reload Nginx
nginx -t && systemctl reload nginx
```

Certbot auto-renews certificates via systemd timer (`systemctl status certbot.timer`).

---

## 5. Verify Production & `wss://YOUR_DOMAIN.com/ws`

1. **Health check:**
   ```bash
   curl -I https://YOUR_DOMAIN.com/api/health
   ```
   Should return `200 OK` with `{"ok":true,"rooms":0,"mode":"blockops-host"}`.

2. **LAN info disabled in production:**
   ```bash
   curl -s https://YOUR_DOMAIN.com/api/lan-info
   ```
   Should return HTTP `403` (`{"ok":false,"error":"LAN info is disabled in production"}`).

3. **WebSocket (`wss://`):**
   - Open `https://YOUR_DOMAIN.com` in your browser.
   - Open DevTools → **Network → WS** and confirm a `101 Switching Protocols` connection to `wss://YOUR_DOMAIN.com/ws`.
   - Create/join a multiplayer room and verify real-time sync.

---

## 6. Updating & Redeploying

Whenever you push new code:

```bash
cd /var/www/blockops
git pull
npm ci
npm run build
npm run build:server
pm2 reload blockops
```

Check logs anytime with:

```bash
pm2 logs blockops
```
