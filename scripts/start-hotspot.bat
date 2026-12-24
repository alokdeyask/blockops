@echo off
title BlockOps Hotspot / LAN Server Host
set PORT=3000
set NODE_ENV=production

echo ========================================
echo   BlockOps Hotspot / LAN Server Host
echo ========================================
echo 1. Turn ON Windows Mobile Hotspot (or same Wi-Fi).
echo 2. On phones: open BlockOps -^> Multiplayer -^> Hotspot / LAN.
echo 3. Enter one of these Host IPs:
node -e "const os=require('os');const nets=os.networkInterfaces();for(const [n,l] of Object.entries(nets)){for(const a of l||[]){if(a.family==='IPv4'&&!a.internal&&!a.address.startsWith('169.254.')){console.log('   -> '+a.address+':3000   ('+n+')');}}}"
echo ========================================

if not exist "dist" (
  echo Building BlockOps bundle first...
  call npm run build
)

call npm start
