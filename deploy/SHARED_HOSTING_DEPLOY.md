# Hostinger Shared Hosting Deployment Guide — BlockOps: Voxel Warfare

This guide explains how to deploy **BlockOps: Voxel Warfare** on **Hostinger Shared Hosting** (`public_html/`).

> **Important:** Hostinger Shared Hosting runs static files (`HTML/JS/CSS`) and PHP, not persistent Node.js/WebSocket servers.
> - **Works out of the box on Shared Hosting:** Full **Single-Player Survival** (23 voxel maps, 32 weapons, 7 mob types, 5 milestone bosses, camos/reticles progression, mobile controls, and offline PWA).
> - **Smooth performance defaults:** Default settings are tuned to **60 FPS** cap (`High` quality on PC, `Performance` quality on mobile) so devices stay smooth without overheating or stuttering. Players can still adjust FPS (`30 / 60 / 120 / Unlimited`) and Quality in Settings.
> - **Online Multiplayer note:** Live multiplayer rooms (`/ws`) require a Node.js WebSocket server (which Shared Hosting cannot keep running) or a serverless backend (e.g., hosting `dist-server/server.js` on Render/Fly.io and connecting via `wss://`).

---

## 1. Build the Static Production Bundle

On your computer, run:

```bash
npm run build
```

This generates the complete static site inside the `dist/` folder (including `.htaccess`, `index.html`, `sw.js`, `manifest.webmanifest`, and `assets/`).

---

## 2. Upload `dist/` to Hostinger Shared Hosting

1. Log in to **Hostinger hPanel** → **Websites** → **Manage** → **File Manager**.
2. Open `public_html/` (make sure it is empty or back up old files first).
3. Upload **everything inside `dist/`** into `public_html/`:
   - `index.html`
   - `.htaccess` *(enable "Show Hidden Files" in File Manager to verify `.htaccess` is present)*
   - `sw.js`, `registerSW.js`, `manifest.webmanifest`, `workbox-*.js`
   - `assets/` folder
   - `src/` folder (if present in `dist/`) and icons (`favicon.ico`, `apple-touch-icon.png`, `icon.svg`, `pwa-*.png`)
4. Make sure SSL is enabled in **hPanel → Security → SSL** (Free Let's Encrypt SSL).

---

## 3. Verify Your Site

Open `https://YOUR_DOMAIN.com` in your browser:
- Confirm it redirects `http://` → `https://` automatically.
- Launch **Single-Player Survival** and verify smooth 60 FPS gameplay on both desktop and mobile.
- Check DevTools → **Application → Service Workers** to confirm PWA installation works.
