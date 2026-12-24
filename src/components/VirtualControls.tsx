import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronUp,
  Crosshair,
  HeartPulse,
  RotateCw,
  Zap,
} from 'lucide-react';
import { DEFAULT_HUD_LAYOUT, HudLayout } from '../shared/hudLayout';
import { KeybindsConfig, formatKeyCode } from '../shared/settings';

interface VirtualControlsProps {
  active: boolean;
  phoneMode: boolean;
  adsActive: boolean;
  crouching: boolean;
  targetLocked: boolean;
  autoFireOnLock?: boolean;
  buttonScale?: number;
  leftFireEnabled?: boolean;
  hapticsEnabled?: boolean;
  hudLayout?: HudLayout;
  dashCooldownRatio: number;
  nearDownedTeammate?: boolean;
  keybinds: KeybindsConfig;
  showKeyHints: boolean;
  onJoystickMove: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number, fromFireDrag?: boolean) => void;
  onFireChange: (firing: boolean) => void;
  onAdsChange: (ads: boolean) => void;
  onReviveChange?: (reviving: boolean) => void;
  onJump: () => void;
  onDash: () => void;
  onReload: () => void;
  onCrouch: () => void;
  onSwitchWeapon: (slot: 'primary' | 'pistol') => void;
  activeSlot: 'primary' | 'pistol';
}

const JOY_BASE_SIZE = 100;
const THUMB_MAX = 36;
const DEAD_ZONE = 0.08;

const BulletIcon: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M7 17L13.5 10.5C15.5 8.5 18 7 19.5 6.5C19 8 17.5 10.5 15.5 12.5L9 19L7 17Z"
      fill="currentColor"
      fillOpacity="0.92"
    />
    <path d="M5 19L7 17L9 19L7 21L5 19Z" stroke="currentColor" strokeWidth="1.4" />
    <path d="M4.5 12.5H7.5M11.5 4.5V7.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
  </svg>
);

const CrouchIcon: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="13" cy="6" r="2.2" fill="currentColor" />
    <path
      d="M12.5 9.5L9.5 13L13.5 14.5L15 19M9.5 13L7 16.5L10.5 18.5"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

function pulseHaptic(enabled: boolean, ms = 10): void {
  if (!enabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // ignore unsupported browsers
  }
}

export const VirtualControls: React.FC<VirtualControlsProps> = ({
  active,
  phoneMode,
  adsActive,
  crouching,
  targetLocked,
  autoFireOnLock = false,
  buttonScale = 1.0,
  leftFireEnabled = false,
  hapticsEnabled = true,
  hudLayout = DEFAULT_HUD_LAYOUT,
  dashCooldownRatio,
  nearDownedTeammate,
  keybinds,
  onJoystickMove,
  onLookDelta,
  onFireChange,
  onAdsChange,
  onReviveChange,
  onJump,
  onDash,
  onReload,
  onCrouch,
}) => {
  const joyPointerId = useRef<number | null>(null);
  const joyOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastLookEventAt = useRef<number>(0);
  const rightFirePointerId = useRef<number | null>(null);
  const lastFireLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const leftFirePointerId = useRef<number | null>(null);
  const activeFiresRef = useRef<number>(0);

  const [joyOrigin, setJoyOrigin] = useState<{ x: number; y: number }>({ x: 110, y: 320 });
  const [thumbOffset, setThumbOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);
  const [sprintingJoy, setSprintingJoy] = useState(false);
  const [firingRight, setFiringRight] = useState(false);
  const [firingLeft, setFiringLeft] = useState(false);

  const clearAllPointers = () => {
    joyPointerId.current = null;
    lookPointerId.current = null;
    rightFirePointerId.current = null;
    leftFirePointerId.current = null;
    if (activeFiresRef.current > 0) {
      activeFiresRef.current = 0;
      onFireChange(false);
    }
    setJoyActive(false);
    setSprintingJoy(false);
    setThumbOffset({ x: 0, y: 0 });
    setFiringRight(false);
    setFiringLeft(false);
    onJoystickMove(0, 0);
  };

  useEffect(() => {
    if (!active) {
      clearAllPointers();
      return;
    }

    const handleGlobalRelease = (e: PointerEvent) => {
      if (lookPointerId.current === e.pointerId) {
        lookPointerId.current = null;
      }
      if (joyPointerId.current === e.pointerId) {
        joyPointerId.current = null;
        setJoyActive(false);
        setSprintingJoy(false);
        setThumbOffset({ x: 0, y: 0 });
        onJoystickMove(0, 0);
      }
      if (rightFirePointerId.current === e.pointerId) {
        rightFirePointerId.current = null;
        setFiringRight(false);
        activeFiresRef.current = Math.max(0, activeFiresRef.current - 1);
        if (activeFiresRef.current === 0) onFireChange(false);
      }
      if (leftFirePointerId.current === e.pointerId) {
        leftFirePointerId.current = null;
        setFiringLeft(false);
        activeFiresRef.current = Math.max(0, activeFiresRef.current - 1);
        if (activeFiresRef.current === 0) onFireChange(false);
      }
    };

    const handleBlur = () => clearAllPointers();

    window.addEventListener('pointerup', handleGlobalRelease);
    window.addEventListener('pointercancel', handleGlobalRelease);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('pointerup', handleGlobalRelease);
      window.removeEventListener('pointercancel', handleGlobalRelease);
      window.removeEventListener('blur', handleBlur);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  if (!active) return null;

  const beginFire = () => {
    pulseHaptic(hapticsEnabled, 10);
    activeFiresRef.current += 1;
    if (activeFiresRef.current === 1) onFireChange(true);
  };

  const endFire = () => {
    activeFiresRef.current = Math.max(0, activeFiresRef.current - 1);
    if (activeFiresRef.current === 0) onFireChange(false);
  };

  const updateFloatingJoystick = (clientX: number, clientY: number) => {
    let dx = clientX - joyOriginRef.current.x;
    let dy = clientY - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);

    if (dist > THUMB_MAX) {
      dx = (dx / dist) * THUMB_MAX;
      dy = (dy / dist) * THUMB_MAX;
    }

    setThumbOffset({ x: dx, y: dy });

    let nx = dx / THUMB_MAX;
    let ny = -dy / THUMB_MAX;
    const mag = Math.hypot(nx, ny);

    if (mag < DEAD_ZONE) {
      nx = 0;
      ny = 0;
      setSprintingJoy(false);
    } else {
      const rescaled = (mag - DEAD_ZONE) / (1 - DEAD_ZONE);
      const curved = Math.pow(Math.min(1, rescaled), 1.15);
      nx = (nx / mag) * curved;
      ny = (ny / mag) * curved;
      setSprintingJoy(curved > 0.78 && ny > 0.42);
    }

    onJoystickMove(nx, ny);
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    setJoyActive(false);
    setSprintingJoy(false);
    setThumbOffset({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  const dashReady = dashCooldownRatio <= 0.01;
  const baseScale = Math.max(0.85, Math.min(1.2, buttonScale));
  const joySize = Math.round(JOY_BASE_SIZE * (phoneMode ? baseScale : 0.98));
  const dashRadius = 16.5;
  const dashCircumference = 2 * Math.PI * dashRadius;
  const dashOffset = dashCircumference * Math.max(0, Math.min(1, dashCooldownRatio));

  const anchoredStyle = (
    id: keyof HudLayout,
    width: number,
    height: number
  ): React.CSSProperties => {
    const cfg = hudLayout[id] ?? DEFAULT_HUD_LAYOUT[id];
    const scale = phoneMode ? cfg.scale * baseScale : cfg.scale;
    return {
      left: `${cfg.xPct}%`,
      top: `${cfg.yPct}%`,
      width,
      height,
      opacity: cfg.opacity,
      transform: `translate(-50%, -50%) scale(${scale})`,
      touchAction: 'none',
    };
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden select-none touch-none">
      {/* RIGHT-HALF / FULL-SCREEN DRAG-TO-LOOK SURFACE (works independently of Fire & Joystick) */}
      <div
        className="pointer-events-auto fixed inset-0 touch-none"
        style={{ touchAction: 'none' }}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          const now = performance.now();
          // Allow takeover if a prior touch ended without firing up/cancel/lostpointercapture
          if (
            lookPointerId.current !== null &&
            lookPointerId.current !== e.pointerId &&
            now - lastLookEventAt.current < 450
          ) {
            return;
          }
          lookPointerId.current = e.pointerId;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          lastLookEventAt.current = now;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore browsers that disallow capture on interrupted pointers
          }
        }}
        onPointerMove={(e) => {
          if (lookPointerId.current !== e.pointerId) return;
          const dx = e.clientX - lastLookPos.current.x;
          const dy = e.clientY - lastLookPos.current.y;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          lastLookEventAt.current = performance.now();
          if (dx !== 0 || dy !== 0) {
            onLookDelta(dx * 1.35, dy * 1.35, false);
          }
        }}
        onPointerUp={(e) => {
          if (lookPointerId.current === e.pointerId) lookPointerId.current = null;
        }}
        onPointerCancel={(e) => {
          if (lookPointerId.current === e.pointerId) lookPointerId.current = null;
        }}
        onLostPointerCapture={(e) => {
          if (lookPointerId.current === e.pointerId) lookPointerId.current = null;
        }}
      />

      {/* DYNAMIC FLOATING JOYSTICK ZONE (unlocked left half below minimap) */}
      <div
        className="pointer-events-auto fixed touch-none"
        style={{ left: 0, width: '44%', top: 96, bottom: 0, touchAction: 'none' }}
        onPointerDown={(e) => {
          e.stopPropagation();
          if (joyPointerId.current !== null) return;
          joyPointerId.current = e.pointerId;
          joyOriginRef.current = { x: e.clientX, y: e.clientY };
          setJoyOrigin({ x: e.clientX, y: e.clientY });
          setThumbOffset({ x: 0, y: 0 });
          setJoyActive(true);
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          onJoystickMove(0, 0);
        }}
        onPointerMove={(e) => {
          if (joyPointerId.current !== e.pointerId) return;
          e.stopPropagation();
          updateFloatingJoystick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (joyPointerId.current !== e.pointerId) return;
          e.stopPropagation();
          resetJoystick();
        }}
        onPointerCancel={(e) => {
          if (joyPointerId.current !== e.pointerId) return;
          e.stopPropagation();
          resetJoystick();
        }}
        onLostPointerCapture={(e) => {
          if (joyPointerId.current === e.pointerId) {
            resetJoystick();
          }
        }}
      />

      {/* Floating Joystick Visual (fades smoothly in under thumb, vanishes cleanly when released) */}
      <div
        className="pointer-events-none fixed z-10 transition-opacity duration-150"
        style={{
          left: joyOrigin.x - joySize / 2,
          top: joyOrigin.y - joySize / 2,
          width: joySize,
          height: joySize,
          opacity: joyActive ? 1 : 0,
        }}
      >
        <div
          style={{
            width: joySize,
            height: joySize,
            background: 'rgba(15, 23, 42, 0.34)',
          }}
          className={`relative flex items-center justify-center rounded-full border select-none ${
            sprintingJoy
              ? 'border-amber-400/90 shadow-[0_0_16px_rgba(245,158,11,0.35)]'
              : 'border-white/40'
          }`}
        >
          <ChevronUp
            className={`absolute top-1 h-3.5 w-3.5 transition-colors ${
              sprintingJoy ? 'text-amber-300' : 'text-white/55'
            }`}
          />
          <div className="absolute bottom-2 h-1 w-1 rounded-full bg-white/35" />
          <div className="absolute left-2 h-1 w-1 rounded-full bg-white/35" />
          <div className="absolute right-2 h-1 w-1 rounded-full bg-white/35" />
          <div
            style={{
              transform: `translate3d(${thumbOffset.x}px, ${thumbOffset.y}px, 0)`,
              background: sprintingJoy ? 'rgba(251, 191, 36, 0.72)' : 'rgba(241, 245, 249, 0.56)',
            }}
            className="h-10 w-10 rounded-full border border-white/60 shadow-md"
          />
        </div>
      </div>

      {/* Subtle anchor ring hint only while thumb is idle in Phone Mode */}
      {phoneMode && !joyActive && (
        <div
          className="pointer-events-none fixed z-0 flex items-center justify-center rounded-full border border-dashed border-white/20"
          style={{
            left: 'max(1.2rem, env(safe-area-inset-left))',
            bottom: 'max(1.6rem, calc(env(safe-area-inset-bottom) + 1rem))',
            width: 56,
            height: 56,
          }}
        >
          <div className="h-3 w-3 rounded-full bg-white/15" />
        </div>
      )}

      {/* Contextual Hold Revive Button (Co-op only) */}
      {nearDownedTeammate && onReviveChange && (
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            onReviveChange(true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            onReviveChange(false);
          }}
          onPointerCancel={(e) => {
            e.stopPropagation();
            onReviveChange(false);
          }}
          style={{
            right: 'max(1rem, env(safe-area-inset-right))',
            top: '38%',
          }}
          className="codm-btn pointer-events-auto absolute flex h-9 items-center gap-1.5 rounded-full !border-cyan-300/80 !bg-cyan-500/35 px-3 text-[11px] font-bold text-cyan-100 shadow-lg"
        >
          <HeartPulse className="h-4 w-4 text-cyan-200" />
          <span>{phoneMode ? 'REVIVE' : `REVIVE [${formatKeyCode(keybinds.revive)}]`}</span>
        </button>
      )}

      {/* OPTIONAL SECONDARY LEFT FIRE */}
      {phoneMode && leftFireEnabled && hudLayout.leftFire.visible && (
        <button
          type="button"
          aria-label="Secondary Fire"
          onPointerDown={(e) => {
            e.stopPropagation();
            if (leftFirePointerId.current !== null) return;
            leftFirePointerId.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            setFiringLeft(true);
            beginFire();
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            if (leftFirePointerId.current === e.pointerId) {
              leftFirePointerId.current = null;
              setFiringLeft(false);
              endFire();
            }
          }}
          onPointerCancel={(e) => {
            e.stopPropagation();
            if (leftFirePointerId.current === e.pointerId) {
              leftFirePointerId.current = null;
              setFiringLeft(false);
              endFire();
            }
          }}
          onLostPointerCapture={(e) => {
            if (leftFirePointerId.current === e.pointerId) {
              leftFirePointerId.current = null;
              setFiringLeft(false);
              endFire();
            }
          }}
          style={anchoredStyle('leftFire', 46, 46)}
          className={`codm-btn pointer-events-auto fixed flex items-center justify-center rounded-full ${
            firingLeft
              ? '!border-red-400 !bg-red-500/45 text-white'
              : targetLocked
                ? '!border-red-400/85 text-red-200'
                : '!border-amber-400/65 text-amber-200'
          }`}
        >
          <BulletIcon className="h-5 w-5" />
        </button>
      )}

      {/* PRIMARY RIGHT FIRE (Free Fire-style drag-to-aim/headshot enabled!) */}
      {hudLayout.primaryFire.visible && (
        <button
          type="button"
          aria-label="Fire"
          onPointerDown={(e) => {
            e.stopPropagation();
            if (rightFirePointerId.current !== null) return;
            rightFirePointerId.current = e.pointerId;
            lastFireLookPos.current = { x: e.clientX, y: e.clientY };
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            setFiringRight(true);
            beginFire();
          }}
          onPointerMove={(e) => {
            if (rightFirePointerId.current !== e.pointerId) return;
            e.stopPropagation();
            const dx = e.clientX - lastFireLookPos.current.x;
            const dy = e.clientY - lastFireLookPos.current.y;
            lastFireLookPos.current = { x: e.clientX, y: e.clientY };
            if (dx !== 0 || dy !== 0) {
              onLookDelta(dx * 1.25, dy * 1.25, true);
            }
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            if (rightFirePointerId.current === e.pointerId) {
              rightFirePointerId.current = null;
              setFiringRight(false);
              endFire();
            }
          }}
          onPointerCancel={(e) => {
            e.stopPropagation();
            if (rightFirePointerId.current === e.pointerId) {
              rightFirePointerId.current = null;
              setFiringRight(false);
              endFire();
            }
          }}
          onLostPointerCapture={(e) => {
            if (rightFirePointerId.current === e.pointerId) {
              rightFirePointerId.current = null;
              setFiringRight(false);
              endFire();
            }
          }}
          style={anchoredStyle('primaryFire', 72, 72)}
          className={`codm-btn pointer-events-auto fixed flex items-center justify-center rounded-full shadow-lg ${
            firingRight
              ? '!border-2 !border-red-400 !bg-red-500/45 text-white'
              : targetLocked
                ? '!border-2 !border-red-400/90 text-red-100 shadow-[0_0_18px_rgba(239,68,68,0.45)]'
                : '!border-2 !border-amber-400/80 text-amber-200'
          }`}
        >
          <BulletIcon className="h-7 w-7" />
          {autoFireOnLock && phoneMode && (
            <span
              className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-400 shadow-[0_0_6px_#ef4444]"
              aria-hidden="true"
            />
          )}
        </button>
      )}

      {/* JUMP */}
      {hudLayout.jump.visible && (
        <button
          type="button"
          aria-label="Jump"
          onPointerDown={(e) => {
            e.stopPropagation();
            pulseHaptic(hapticsEnabled, 8);
            onJump();
          }}
          style={anchoredStyle('jump', 44, 44)}
          className="codm-btn pointer-events-auto fixed flex items-center justify-center rounded-full text-slate-100"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}

      {/* ADS / SCOPE */}
      {hudLayout.ads.visible && (
        <button
          type="button"
          aria-label="Aim Down Sights"
          onPointerDown={(e) => {
            e.stopPropagation();
            pulseHaptic(hapticsEnabled, 8);
            onAdsChange(!adsActive);
          }}
          style={anchoredStyle('ads', 48, 48)}
          className={`codm-btn pointer-events-auto fixed flex items-center justify-center rounded-full ${
            adsActive
              ? '!border-amber-400 !bg-amber-500/40 text-amber-200'
              : 'text-slate-100'
          }`}
        >
          <Crosshair className="h-5 w-5" />
        </button>
      )}

      {/* CROUCH */}
      {hudLayout.crouch.visible && (
        <button
          type="button"
          aria-label="Crouch"
          onPointerDown={(e) => {
            e.stopPropagation();
            pulseHaptic(hapticsEnabled, 8);
            onCrouch();
          }}
          style={anchoredStyle('crouch', 42, 42)}
          className={`codm-btn pointer-events-auto fixed flex items-center justify-center rounded-full ${
            crouching
              ? '!border-amber-400 !bg-amber-500/35 text-amber-200'
              : 'text-slate-100'
          }`}
        >
          <CrouchIcon className="h-5 w-5" />
        </button>
      )}

      {/* RELOAD */}
      {hudLayout.reload.visible && (
        <button
          type="button"
          aria-label="Reload"
          onPointerDown={(e) => {
            e.stopPropagation();
            pulseHaptic(hapticsEnabled, 8);
            onReload();
          }}
          style={anchoredStyle('reload', 40, 40)}
          className="codm-btn pointer-events-auto fixed flex items-center justify-center rounded-full text-amber-200"
        >
          <RotateCw className="h-4 w-4" />
        </button>
      )}

      {/* DASH */}
      {hudLayout.dash.visible && (
        <button
          type="button"
          aria-label="Dash"
          onPointerDown={(e) => {
            e.stopPropagation();
            pulseHaptic(hapticsEnabled, 12);
            onDash();
          }}
          style={anchoredStyle('dash', 40, 40)}
          className={`codm-btn pointer-events-auto fixed flex items-center justify-center rounded-full ${
            dashReady ? '!border-cyan-400/75 text-cyan-200' : 'text-slate-400'
          }`}
        >
          <svg
            width="40"
            height="40"
            viewBox="0 0 38 38"
            className="pointer-events-none absolute inset-0 -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="19"
              cy="19"
              r={dashRadius}
              fill="none"
              stroke="rgba(148,163,184,0.22)"
              strokeWidth="2.5"
            />
            <circle
              cx="19"
              cy="19"
              r={dashRadius}
              fill="none"
              stroke={dashReady ? '#22d3ee' : '#94a3b8'}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={dashCircumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <Zap className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};
