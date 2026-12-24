#!/usr/bin/env sh
# BlockOps LAN / Hotspot Host Launcher (Linux / macOS / Android Termux)
set -e

PORT="${PORT:-3000}"
export NODE_ENV="${NODE_ENV:-production}"

echo "========================================"
echo "  BlockOps Hotspot / LAN Server Host"
echo "========================================"
echo "1. Turn ON your Hotspot (or connect all devices to the same Wi-Fi)."
echo "2. Friends open BlockOps -> Multiplayer -> Hotspot / LAN (No Internet)."
echo "3. Enter one of these Host IPs:"
node -e "
const os = require('os');
const nets = os.networkInterfaces();
let found = 0;
for (const [name, list] of Object.entries(nets)) {
  for (const a of list || []) {
    if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) {
      console.log('   -> ' + a.address + ':${PORT}   (' + name + ')');
      found++;
    }
  }
}
if (!found) console.log('   -> Turn on Wi-Fi/Hotspot and restart this script.');
"
echo "========================================"

if [ ! -d "dist" ]; then
  echo "Building BlockOps bundle first..."
  npm run build
fi

exec npm start
