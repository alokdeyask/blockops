import React, { useImperativeHandle, useRef, useState } from 'react';
import { LARGE_MAPS, MapId, MinimapSnapshot } from '../shared/types';
import { generateVoxelMap, getBlock } from '../shared/voxelMap';

export interface TacticalMinimapHandle {
  draw: (snap: MinimapSnapshot) => void;
}

const BASE_RADAR_RADIUS = 28; // meters visible inside circular radar on standard maps
const LARGE_RADAR_RADIUS = 44; // zoomed-out view for large CoD maps
const WALL_TEX_SCALE = 3; // crisp wall mask canvas

interface CachedWallMask {
  canvas: HTMLCanvasElement;
  minX: number;
  minZ: number;
  sizeX: number;
  sizeZ: number;
}

function buildWallMaskCanvas(mapId: MapId): CachedWallMask {
  const map = generateVoxelMap(mapId);
  const canvas = document.createElement('canvas');
  canvas.width = map.sizeX * WALL_TEX_SCALE;
  canvas.height = map.sizeZ * WALL_TEX_SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { canvas, minX: map.minX, minZ: map.minZ, sizeX: map.sizeX, sizeZ: map.sizeZ };
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let gz = 0; gz < map.sizeZ; gz++) {
    const wz = map.minZ + gz;
    for (let gx = 0; gx < map.sizeX; gx++) {
      const wx = map.minX + gx;
      let highest = -1;
      let isWater = false;
      for (let y = 10; y >= 0; y--) {
        const b = getBlock(map.grid, wx, y, wz);
        if (b !== 0) {
          highest = y;
          isWater = b === 34;
          break;
        }
      }
      if (isWater) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
        ctx.fillRect(gx * WALL_TEX_SCALE, gz * WALL_TEX_SCALE, WALL_TEX_SCALE, WALL_TEX_SCALE);
      } else if (highest >= 2) {
        ctx.fillStyle = highest >= 5 ? 'rgba(203, 213, 225, 0.62)' : 'rgba(148, 163, 184, 0.48)';
        ctx.fillRect(gx * WALL_TEX_SCALE, gz * WALL_TEX_SCALE, WALL_TEX_SCALE, WALL_TEX_SCALE);
      } else if (highest >= 0) {
        ctx.fillStyle = 'rgba(71, 85, 105, 0.25)';
        ctx.fillRect(gx * WALL_TEX_SCALE, gz * WALL_TEX_SCALE, WALL_TEX_SCALE, WALL_TEX_SCALE);
      }
    }
  }
  return { canvas, minX: map.minX, minZ: map.minZ, sizeX: map.sizeX, sizeZ: map.sizeZ };
}

export const TacticalMinimap = React.forwardRef<TacticalMinimapHandle>((_, ref) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wallCacheRef = useRef<Partial<Record<MapId, CachedWallMask>>>({});
  const [zoomedOut, setZoomedOut] = useState(false);
  const zoomedOutRef = useRef(false);
  zoomedOutRef.current = zoomedOut;

  useImperativeHandle(ref, () => ({
    draw(snap: MinimapSnapshot) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 124;
      const cssH = canvas.clientHeight || 124;
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cx = cssW * 0.5;
      const cy = cssH * 0.5;
      const radius = Math.min(cx, cy) - 4;
      const isLarge = LARGE_MAPS.has(snap.mapId);
      const worldRadius = zoomedOutRef.current
        ? (isLarge ? 56 : 42)
        : (isLarge ? LARGE_RADAR_RADIUS : BASE_RADAR_RADIUS);
      const pxPerMeter = radius / worldRadius;

      ctx.clearRect(0, 0, cssW, cssH);

      // Circular radar clip
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();

      // Deep tactical background
      ctx.fillStyle = 'rgba(9, 13, 22, 0.92)';
      ctx.fillRect(0, 0, cssW, cssH);

      // Static terrain walls rotated with playerYaw so UP = camera forward
      let wallMask = wallCacheRef.current[snap.mapId];
      if (!wallMask) {
        wallMask = buildWallMaskCanvas(snap.mapId);
        wallCacheRef.current[snap.mapId] = wallMask;
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(snap.playerYaw);
      ctx.drawImage(
        wallMask.canvas,
        (wallMask.minX - snap.playerX) * pxPerMeter,
        (wallMask.minZ - snap.playerZ) * pxPerMeter,
        wallMask.sizeX * pxPerMeter,
        wallMask.sizeZ * pxPerMeter
      );
      ctx.restore();

      // Subtle range rings
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.5, 0, Math.PI * 2);
      ctx.stroke();

      // Player FOV Cone (always pointing UP)
      ctx.fillStyle = 'rgba(245, 158, 11, 0.13)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius * 0.85, -Math.PI / 2 - 0.52, -Math.PI / 2 + 0.52);
      ctx.closePath();
      ctx.fill();

      const cosY = Math.cos(snap.playerYaw);
      const sinY = Math.sin(snap.playerYaw);

      // Telegraphed Arena Hazards (Co-op Bosses)
      if (snap.hazards) {
        for (let i = 0; i < snap.hazards.length; i++) {
          const h = snap.hazards[i];
          const dx = h.x - snap.playerX;
          const dz = h.z - snap.playerZ;
          const rx = (dx * cosY - dz * sinY) * pxPerMeter;
          const ry = (dx * sinY + dz * cosY) * pxPerMeter;
          const radPx = Math.max(4, h.radius * pxPerMeter);
          ctx.beginPath();
          ctx.arc(cx + rx, cy + ry, radPx, 0, Math.PI * 2);
          ctx.fillStyle = h.active ? 'rgba(239, 68, 68, 0.25)' : 'rgba(245, 158, 11, 0.16)';
          ctx.fill();
          ctx.strokeStyle = h.active ? '#ef4444' : '#f59e0b';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      // LMS Shrinking Safe Zone Ring
      if (snap.safeZone) {
        const zdx = snap.safeZone.centerX - snap.playerX;
        const zdz = snap.safeZone.centerZ - snap.playerZ;
        const zrx = (zdx * cosY - zdz * sinY) * pxPerMeter;
        const zry = (zdx * sinY + zdz * cosY) * pxPerMeter;
        const zrad = Math.max(3, snap.safeZone.radius * pxPerMeter);
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.88)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(cx + zrx, cy + zry, zrad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Hardpoint Capture Zone
      if (snap.hardpoint) {
        const hdx = snap.hardpoint.x - snap.playerX;
        const hdz = snap.hardpoint.z - snap.playerZ;
        const hrx = (hdx * cosY - hdz * sinY) * pxPerMeter;
        const hry = (hdx * sinY + hdz * cosY) * pxPerMeter;
        const hrad = Math.max(5, snap.hardpoint.radius * pxPerMeter);
        ctx.beginPath();
        ctx.arc(cx + hrx, cy + hry, hrad, 0, Math.PI * 2);
        ctx.fillStyle =
          snap.hardpoint.owner === 'alpha'
            ? 'rgba(56, 189, 248, 0.24)'
            : snap.hardpoint.owner === 'bravo'
              ? 'rgba(239, 68, 68, 0.24)'
              : 'rgba(245, 158, 11, 0.2)';
        ctx.fill();
        ctx.strokeStyle =
          snap.hardpoint.owner === 'alpha'
            ? '#38bdf8'
            : snap.hardpoint.owner === 'bravo'
              ? '#ef4444'
              : '#fbbf24';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Supply Drops (Health = emerald, Shield = cyan, Ammo = amber, Weapon = violet)
      for (let i = 0; i < snap.supplies.length; i++) {
        const s = snap.supplies[i];
        const dx = s.x - snap.playerX;
        const dz = s.z - snap.playerZ;
        let rx = (dx * cosY - dz * sinY) * pxPerMeter;
        let ry = (dx * sinY + dz * cosY) * pxPerMeter;
        const distPx = Math.hypot(rx, ry);
        const clamped = distPx > radius - 6;
        if (clamped) {
          const scale = (radius - 6) / distPx;
          rx *= scale;
          ry *= scale;
        }
        const sx = cx + rx;
        const sy = cy + ry;
        ctx.fillStyle =
          s.type === 'health'
            ? '#10b981'
            : s.type === 'shield'
              ? '#38bdf8'
              : s.type === 'ammo'
                ? '#f59e0b'
                : '#a855f7';
        ctx.fillRect(sx - 2.8, sy - 2.8, 5.6, 5.6);
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx - 2.8, sy - 2.8, 5.6, 5.6);
      }

      // Co-op Teammates (Blue/Cyan dots; Amber/Cyan medical cross when Downed)
      if (snap.teammates) {
        for (let i = 0; i < snap.teammates.length; i++) {
          const t = snap.teammates[i];
          const dx = t.x - snap.playerX;
          const dz = t.z - snap.playerZ;
          let rx = (dx * cosY - dz * sinY) * pxPerMeter;
          let ry = (dx * sinY + dz * cosY) * pxPerMeter;
          const distPx = Math.hypot(rx, ry);
          const edgeR = radius - 6;
          if (distPx > edgeR) {
            const scale = edgeR / distPx;
            rx *= scale;
            ry *= scale;
          }
          const tx = cx + rx;
          const ty = cy + ry;
          if (t.downed) {
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(tx - 4, ty);
            ctx.lineTo(tx + 4, ty);
            ctx.moveTo(tx, ty - 4);
            ctx.lineTo(tx, ty + 4);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(tx, ty, 3.6, 0, Math.PI * 2);
            ctx.fillStyle = '#38bdf8';
            ctx.fill();
            ctx.strokeStyle = '#090d16';
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }

      // Enemies & Boss blips
      for (let i = 0; i < snap.enemies.length; i++) {
        const e = snap.enemies[i];
        const dx = e.x - snap.playerX;
        const dz = e.z - snap.playerZ;
        let rx = (dx * cosY - dz * sinY) * pxPerMeter;
        let ry = (dx * sinY + dz * cosY) * pxPerMeter;
        const distPx = Math.hypot(rx, ry);
        const edgeR = radius - (e.isBoss ? 7 : 5);
        const clamped = distPx > edgeR;
        if (clamped) {
          const scale = edgeR / distPx;
          rx *= scale;
          ry *= scale;
        }
        const ex = cx + rx;
        const ey = cy + ry;

        if (e.isBoss) {
          ctx.save();
          ctx.translate(ex, ey);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(-4.5, -4.5, 9, 9);
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(-4.5, -4.5, 9, 9);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(ex, ey, clamped ? 2.6 : 3.4, 0, Math.PI * 2);
          ctx.fillStyle = clamped ? 'rgba(239, 68, 68, 0.75)' : '#ef4444';
          ctx.fill();
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // Player Center Chevron (always faces UP)
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 5.5);
      ctx.lineTo(cx + 4.2, cy + 4);
      ctx.lineTo(cx, cy + 1.8);
      ctx.lineTo(cx - 4.2, cy + 4);
      ctx.closePath();
      ctx.fill();

      ctx.restore();

      // Outer Radar Rim
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating North ("N") Marker on Rim
      const nX = cx + Math.sin(snap.playerYaw) * (radius - 1);
      const nY = cy - Math.cos(snap.playerYaw) * (radius - 1);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(nX, nY, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090d16';
      ctx.font = 'bold 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', nX, nY + 0.5);
    },
  }));

  return (
    <div className="relative flex items-center justify-center rounded-full border border-white/25 bg-[#0b0f17]/50 p-1 shadow-md">
      <canvas
        ref={canvasRef}
        className="hud-minimap-canvas h-[84px] w-[84px] rounded-full sm:h-[96px] sm:w-[96px] lg:h-[116px] lg:w-[116px]"
      />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setZoomedOut((v) => !v);
        }}
        title="Toggle minimap zoom"
        className="pointer-events-auto absolute -right-1 -bottom-1 flex h-5 min-w-[22px] items-center justify-center rounded-full border border-white/30 bg-[#0f172a]/92 px-1 font-mono-num text-[9px] font-bold text-amber-300 active:scale-95"
      >
        {zoomedOut ? 'OUT' : 'Z'}
      </button>
    </div>
  );
});

TacticalMinimap.displayName = 'TacticalMinimap';
