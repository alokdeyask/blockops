import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { FullscreenGuideModal } from './components/FullscreenGuideModal';
import { ProfileModal } from './components/ProfileModal';
import { useAuth } from './contexts/AuthContext';
import { DamageFlashState, GameHud, HitMarkerState } from './components/GameHud';
import { HudEditorModal } from './components/HudEditorModal';
import { ChatMsg, RoomLobby } from './components/RoomLobby';
import { SettingsModal } from './components/SettingsModal';
import { SurvivalHud } from './components/SurvivalHud';
import { TacticalMinimapHandle } from './components/TacticalMinimap';
import { TitleScreen } from './components/TitleScreen';
import { VirtualControls } from './components/VirtualControls';
import { soundEngine } from './game/audio';
import { LocalHudSnapshot, SunFlareState, VoxelFpsEngine } from './game/engine';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  LanInfoResponse,
  ServerMode,
  buildHttpBaseUrl,
  buildWsUrl,
  loadLanConfig,
  normalizeLanHost,
  saveLanConfig,
} from './shared/lanServer';
import {
  enterFullscreen,
  isFullscreenActive,
  onFullscreenChange,
  toggleFullscreen,
} from './shared/fullscreen';
import { HudLayout, loadHudLayout, saveHudLayout } from './shared/hudLayout';
import {
  PlayerProfile,
  loadProfile,
  saveProfile,
} from './shared/profile';
import {
  CamoId,
  ProgressionData,
  ReticleId,
  applyMatchRewards,
  loadProgression,
  saveProgression,
} from './shared/progression';
import {
  ControlMode,
  GameSettings,
  applyControlModePreset,
  loadSettings,
  saveSettings,
} from './shared/settings';
import {
  ALL_MAPS,
  ClientMessage,
  KillFeedEntry,
  MapId,
  PickupToastData,
  RoomSettings,
  RoomState,
  RoomSummary,
  ServerMessage,
  SurvivalDifficulty,
  SurvivalHudState,
  TeamId,
  WEAPONS,
  WeaponId,
} from './shared/types';

const INITIAL_HUD: LocalHudSnapshot = {
  ammoInMag: WEAPONS.m4a1.magSize,
  magSize: WEAPONS.m4a1.magSize,
  reserveAmmo: WEAPONS.m4a1.reserveAmmo,
  reloading: false,
  reloadProgress: 0,
  activeSlot: 'primary',
  weaponId: 'm4a1',
  ads: false,
  sprinting: false,
  crouching: false,
  crosshairSpread: 0.02,
  pointerLocked: false,
  isSniperScoped: false,
  targetLocked: false,
  defaultAimEnabled: true,
  fps: 60,
  frameTimeMs: 16.7,
  dashCooldownRatio: 0,
  grenades: 2,
  holdingGrenade: false,
  nearbyGrenadeAngle: null,
};

export default function App() {
  const { user, loading: authLoading, logout } = useAuth();
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<VoxelFpsEngine | null>(null);
  const minimapRef = useRef<TacticalMinimapHandle | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const roomRef = useRef<RoomState | null>(null);
  const youIdRef = useRef<string | null>(null);
  const survivalActiveRef = useRef(false);
  const sessionTokenRef = useRef<string>(
    (() => {
      try {
        const key = 'blockops_session_token';
        let tok = sessionStorage.getItem(key);
        if (!tok) {
          tok = `st_${Math.random().toString(36).slice(2, 12)}_${Date.now().toString(36)}`;
          sessionStorage.setItem(key, tok);
        }
        return tok;
      } catch {
        return `st_${Math.random().toString(36).slice(2, 12)}`;
      }
    })()
  );

  const initialRoomParam = (() => {
    try {
      const p = new URLSearchParams(window.location.search);
      return (p.get('room') || '').trim().toUpperCase();
    } catch {
      return '';
    }
  })();

  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [lanConfig, setLanConfig] = useState(() => loadLanConfig());
  const [connectNonce, setConnectNonce] = useState(0);
  const [lanInfo, setLanInfo] = useState<LanInfoResponse | null>(null);
  const isOnline = useOnlineStatus();
  const seenEventIdsRef = useRef<Set<string>>(new Set());
  const [playerName, setPlayerName] = useState(() => {
    try {
      return localStorage.getItem('blockops_name') || `Ghost${Math.floor(100 + Math.random() * 899)}`;
    } catch {
      return 'Ghost101';
    }
  });
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [profileOpen, setProfileOpen] = useState(false);
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>('m4a1');
  const [selectedSidearm, setSelectedSidearm] = useState<WeaponId>('pistol');
  const [difficulty, setDifficulty] = useState<SurvivalDifficulty>(() => {
    try {
      const saved = localStorage.getItem('blockops_difficulty_v1');
      if (saved === 'easy' || saved === 'normal' || saved === 'hard') return saved;
    } catch {
      // ignore storage errors
    }
    return 'normal';
  });
  const [soloMapId, setSoloMapId] = useState<MapId | 'random'>(() => {
    try {
      const saved = localStorage.getItem('blockops_solo_map_v1');
      if (saved === 'random') return 'random';
      if (saved && ALL_MAPS.includes(saved as MapId)) return saved as MapId;
    } catch {
      // ignore storage errors
    }
    return 'random';
  });
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [youId, setYouId] = useState<string | null>(null);
  const [survival, setSurvival] = useState<SurvivalHudState | null>(null);
  const [bestRank, setBestRank] = useState(() => {
    try {
      return Number(localStorage.getItem('blockops_best_rank') || '1') || 1;
    } catch {
      return 1;
    }
  });
  const [bestKills, setBestKills] = useState(() => {
    try {
      return Number(localStorage.getItem('blockops_best_kills') || '0') || 0;
    } catch {
      return 0;
    }
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([]);
  const [hud, setHud] = useState<LocalHudSnapshot>(INITIAL_HUD);
  const [hudLayout, setHudLayout] = useState<HudLayout>(() => loadHudLayout());
  const [hudEditorOpen, setHudEditorOpen] = useState(false);
  const [sunFlare, setSunFlare] = useState<SunFlareState>({
    visible: false,
    xPct: 50,
    yPct: 20,
    intensity: 0,
  });
  const [killFeed, setKillFeed] = useState<KillFeedEntry[]>([]);
  const [hitMarker, setHitMarker] = useState<HitMarkerState | null>(null);
  const [damageFlash, setDamageFlash] = useState<DamageFlashState | null>(null);
  const [paused, setPaused] = useState(false);
  const [showScoreboard, setShowScoreboard] = useState(false);
  const [muted, setMuted] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [virtualAds, setVirtualAds] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(() => isFullscreenActive());
  const [fullscreenGuideOpen, setFullscreenGuideOpen] = useState(false);
  const [progression, setProgression] = useState<ProgressionData>(() => loadProgression());
  const [pickupToast, setPickupToast] = useState<PickupToastData | null>(null);
  const [lastReward, setLastReward] = useState<{
    xpGained: number;
    leveledUp: boolean;
    newLevel: number;
  } | null>(null);
  const survivalRewardedRef = useRef(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const progressionRef = useRef(progression);
  progressionRef.current = progression;
  const selectedWeaponRef = useRef(selectedWeapon);
  selectedWeaponRef.current = selectedWeapon;

  useEffect(() => {
    return onFullscreenChange((active) => setIsFullscreen(active));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('blockops_name', playerName);
    } catch {
      // ignore storage errors
    }
  }, [playerName]);

  useEffect(() => {
    saveSettings(settings);
    engineRef.current?.applySettings(settings);
  }, [settings]);

  useEffect(() => {
    saveLanConfig(lanConfig);
  }, [lanConfig]);

  // Discover local LAN / Hotspot host IPs when running against a local BlockOps server
  useEffect(() => {
    let cancelled = false;
    const base = buildHttpBaseUrl(lanConfig.mode, lanConfig.host);
    if (!base) {
      setLanInfo(null);
      return;
    }
    fetch(`${base}/api/lan-info`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LanInfoResponse | null) => {
        if (!cancelled && data && data.ok) {
          setLanInfo(data);
        }
      })
      .catch(() => {
        if (!cancelled) setLanInfo(null);
      });
    return () => {
      cancelled = true;
    };
  }, [lanConfig.mode, lanConfig.host, connectNonce]);

  const sendMsg = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(msg));
      } catch (err) {
        console.warn('[ws] sendMsg error:', (err as Error)?.message ?? err);
      }
    }
  }, []);

  // Initialize Three.js FPS Engine once inside isolated container
  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    const engine = new VoxelFpsEngine(container, {
      onSendState: (state) => {
        sendMsg({ type: 'player:state', ...state });
      },
      onSendShoot: (origin, directions, weaponId, roundId, matchId) => {
        sendMsg({ type: 'player:shoot', origin, directions, weaponId, roundId, matchId });
      },
      onSendThrowGrenade: (origin, velocity, roundId, matchId) => {
        sendMsg({ type: 'player:throw_grenade', origin, velocity, roundId, matchId });
      },
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onPointerLockChange: (locked) => {
        setHud((prev) => ({ ...prev, pointerLocked: locked }));
      },
      onPauseRequest: () => {
        setPaused((prev) => {
          const next = !prev;
          if (survivalActiveRef.current) {
            engineRef.current?.setSurvivalPaused(next);
          }
          return next;
        });
      },
      onSurvivalUpdate: (st) => {
        survivalActiveRef.current = st.active;
        setSurvival(st);
        setBestRank(st.bestRank);
        setBestKills(st.bestKills);
        if (st.gameOver && !survivalRewardedRef.current) {
          survivalRewardedRef.current = true;
          const xpEarned = st.kills * 22 + st.wave * 45 + (st.wave >= 3 ? 60 : 0);
          const weaponXpEarned = st.kills * 18 + st.wave * 15;
          const res = applyMatchRewards(progressionRef.current, {
            xpEarned,
            weaponId: selectedWeaponRef.current,
            weaponXpEarned,
            kills: st.kills,
            won: st.wave >= 3,
          });
          setProgression(res.next);
          saveProgression(res.next);
          setLastReward({
            xpGained: xpEarned,
            leveledUp: res.leveledUp,
            newLevel: res.next.level,
          });
        }
      },
      onSurvivalHit: (damage, headshot, killed) => {
        setHitMarker({
          id: Date.now() + Math.random(),
          headshot,
          killed,
          damage,
        });
      },
      onSurvivalDamaged: (damage, hitAngleRad) => {
        setDamageFlash({ id: Date.now() + Math.random(), damage, hitAngleRad });
      },
      onSurvivalKill: (entry) => {
        setKillFeed((prev) => [entry, ...prev].slice(0, 5));
      },
      onMinimapUpdate: (snap) => {
        minimapRef.current?.draw(snap);
      },
      onSunFlareUpdate: (flare) => {
        setSunFlare((prev) =>
          prev.visible === flare.visible &&
          Math.abs(prev.xPct - flare.xPct) < 1 &&
          Math.abs(prev.yPct - flare.yPct) < 1 &&
          Math.abs(prev.intensity - flare.intensity) < 0.05
            ? prev
            : flare
        );
      },
    });

    engineRef.current = engine;
    engine.applySettings(settingsRef.current);
    engine.setCamo(progressionRef.current.selectedCamo);
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [sendMsg]);

  // WebSocket Connection, 8s Heartbeat RTT & Exponential-Backoff Reconnect/Rejoin
  useEffect(() => {
    let alive = true;
    let reconnectTimer: number | undefined;
    let heartbeatTimer: number | undefined;
    let reconnectAttempt = 0;
    let lastPongAt = Date.now();

    const markSeen = (key?: string): boolean => {
      if (!key) return false;
      const s = seenEventIdsRef.current;
      if (s.has(key)) return true;
      s.add(key);
      if (s.size > 250) {
        const oldest = s.values().next().value;
        if (oldest) s.delete(oldest);
      }
      return false;
    };

    const clearSocket = (ws: WebSocket | null) => {
      if (!ws) return;
      ws.onopen = null;
      ws.onmessage = null;
      ws.onclose = null;
      ws.onerror = null;
      try {
        ws.close();
      } catch {
        // ignore
      }
    };

    const scheduleReconnect = () => {
      if (!alive) return;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      const delay = Math.min(8000, 1000 * Math.pow(2, reconnectAttempt));
      reconnectAttempt = Math.min(reconnectAttempt + 1, 5);
      reconnectTimer = window.setTimeout(connect, delay);
    };

    const connect = () => {
      if (!alive) return;
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = undefined;
      }
      clearSocket(wsRef.current);

      const wsUrl = buildWsUrl(lanConfig.mode, lanConfig.host);
      if (!wsUrl) {
        setConnected(false);
        setReconnecting(false);
        setLatencyMs(null);
        return;
      }
      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl);
      } catch (err) {
        console.warn('[MP] connect failed:', (err as Error)?.message ?? err);
        setConnected(false);
        setLatencyMs(null);
        if (roomRef.current) setReconnecting(true);
        scheduleReconnect();
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (!alive) return;
        reconnectAttempt = 0;
        lastPongAt = Date.now();
        setConnected(true);
        setReconnecting(false);
        setErrorMsg(null);
        try {
          ws.send(JSON.stringify({ type: 'ping', t: Date.now() } satisfies ClientMessage));
          ws.send(JSON.stringify({ type: 'room:list' } satisfies ClientMessage));
          // Seamlessly rejoin the active room after any temporary proxy disconnect
          if (roomRef.current) {
            console.warn(`[MP] reconnected — rejoining room ${roomRef.current.code}`);
            ws.send(
              JSON.stringify({
                type: 'room:rejoin',
                code: roomRef.current.code,
                sessionToken: sessionTokenRef.current,
              } satisfies ClientMessage)
            );
          }
        } catch (err) {
          console.warn('[MP] onopen send error:', (err as Error)?.message ?? err);
        }

        // 8s keepalive ping with live RTT measurement & silent dead-socket detection
        heartbeatTimer = window.setInterval(() => {
          if (!alive || ws.readyState !== WebSocket.OPEN) return;
          if (Date.now() - lastPongAt > 22_000) {
            console.warn('[MP] missed pong timeout — forcing reconnect');
            try {
              ws.close();
            } catch {
              // ignore
            }
            return;
          }
          try {
            ws.send(JSON.stringify({ type: 'ping', t: Date.now() } satisfies ClientMessage));
          } catch (err) {
            console.warn('[MP] heartbeat ping error:', (err as Error)?.message ?? err);
          }
        }, 8_000);
      };

      ws.onmessage = (ev) => {
        if (!alive) return;
        let msg: ServerMessage;
        try {
          msg = JSON.parse(String(ev.data)) as ServerMessage;
        } catch {
          console.warn('[MP] malformed server packet ignored');
          return;
        }

        try {
          if (msg.type === 'pong') {
            lastPongAt = Date.now();
            const rtt = Math.max(1, Date.now() - (Number(msg.t) || Date.now()));
            if (Number.isFinite(rtt) && rtt < 15_000) {
              setLatencyMs(rtt);
            }
            return;
          }

          if (msg.type === 'welcome') {
            // Only overwrite youId if not actively rejoining a room (room:joined restores exact id)
            if (!roomRef.current) {
              youIdRef.current = msg.clientId;
              setYouId(msg.clientId);
            }
          } else if (msg.type === 'room:list') {
            setRooms(msg.rooms);
          } else if (msg.type === 'room:error') {
            setErrorMsg(msg.message);
            if (msg.message.toLowerCase().includes('session expired')) {
              roomRef.current = null;
              setRoom(null);
              engineRef.current?.syncRoomState(null, null);
            }
          } else if (msg.type === 'room:joined') {
            setErrorMsg(null);
            setReconnecting(false);
            setPaused(false);
            setChatMessages([]);
            setKillFeed([]);
            survivalActiveRef.current = false;
            setSurvival(null);
            youIdRef.current = msg.youId;
            roomRef.current = msg.room;
            setYouId(msg.youId);
            setRoom(msg.room);
            engineRef.current?.syncRoomState(msg.room, msg.youId);
          } else if (msg.type === 'room:state') {
            const prevRoom = roomRef.current;
            const prevStatus = prevRoom?.status;
            const prevMe = prevRoom?.players.find((p) => p.id === youIdRef.current);
            const nextMe = msg.room.players.find((p) => p.id === youIdRef.current);
            roomRef.current = msg.room;
            setRoom(msg.room);
            engineRef.current?.syncRoomState(msg.room, youIdRef.current);

            if (prevMe && !prevMe.alive && nextMe?.alive && msg.room.status === 'playing') {
              setPaused(false);
            }

            if (prevStatus !== 'round_end' && msg.room.status === 'round_end') {
              engineRef.current?.exitPointerLock();
              setPaused(false);
              soundEngine.playRoundWin();
              const me = nextMe;
              if (me) {
                const won =
                  msg.room.winnerId === me.id ||
                  (msg.room.winnerTeam !== null && msg.room.winnerTeam === me.team);
                const mult = msg.room.overdriveActive ? 2 : 1;
                const xpEarned = (me.kills * 30 + me.headshots * 15 + me.captures * 10 + (won ? 100 : 40)) * mult;
                const weaponXpEarned = (me.kills * 25 + me.headshots * 12) * mult;
                const res = applyMatchRewards(progressionRef.current, {
                  xpEarned,
                  weaponId: me.weaponId,
                  weaponXpEarned,
                  kills: me.kills,
                  won,
                });
                setProgression(res.next);
                saveProgression(res.next);
                setLastReward({
                  xpGained: xpEarned,
                  leveledUp: res.leveledUp,
                  newLevel: res.next.level,
                });
              }
            }
            if (prevStatus !== 'countdown' && msg.room.status === 'countdown') {
              seenEventIdsRef.current.clear();
              setPaused(false);
              setKillFeed([]);
              setLastReward(null);
            }
          } else if (msg.type === 'supply:claimed') {
            if (markSeen(`sup_${msg.claim.dropId}`)) return;
            engineRef.current?.handleSupplyClaimed(msg.claim);
            const isMe = msg.claim.playerId === youIdRef.current;
            setPickupToast({
              id: Date.now() + Math.random(),
              type: msg.claim.type,
              weaponId: msg.claim.weaponId,
              text: isMe
                ? `YOU GOT ${msg.claim.label}`
                : `${msg.claim.playerName} took ${msg.claim.label}`,
            });
          } else if (msg.type === 'grenade:explode') {
            engineRef.current?.handleGrenadeExplosion(msg.x, msg.y, msg.z, msg.radius);
          } else if (msg.type === 'combat:shot') {
            engineRef.current?.spawnShotVisual(msg.shot);
          } else if (msg.type === 'combat:hit') {
            if (markSeen(msg.eventId)) return;
            engineRef.current?.onLocalHitConfirmed(msg.headshot, msg.killed);
            setHitMarker({
              id: Date.now() + Math.random(),
              headshot: msg.headshot,
              killed: msg.killed,
              damage: msg.damage,
            });
          } else if (msg.type === 'combat:damaged') {
            if (markSeen(msg.eventId)) return;
            engineRef.current?.onLocalDamaged();
            setDamageFlash({ id: Date.now() + Math.random(), damage: msg.damage });
          } else if (msg.type === 'combat:kill') {
            if (markSeen(`kill_${msg.entry.id}`)) return;
            setKillFeed((prev) => [msg.entry, ...prev].slice(0, 5));
          } else if (msg.type === 'chat:message') {
            if (markSeen(`chat_${msg.id}`)) return;
            setChatMessages((prev) => [
              ...prev.slice(-40),
              { id: msg.id, sender: msg.sender, team: msg.team, text: msg.text },
            ]);
          }
        } catch (err) {
          console.warn('[MP] message handling error:', (err as Error)?.message ?? err);
        }
      };

      ws.onerror = () => {
        console.warn('[MP] connection error detected');
      };

      ws.onclose = () => {
        if (!alive) return;
        if (heartbeatTimer) {
          clearInterval(heartbeatTimer);
          heartbeatTimer = undefined;
        }
        setConnected(false);
        setLatencyMs(null);
        if (roomRef.current) {
          setReconnecting(true);
          console.warn('[MP] disconnected during match — scheduling reconnect');
        }
        scheduleReconnect();
      };
    };

    const handlePageHide = () => {
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
    };
    window.addEventListener('pagehide', handlePageHide);

    connect();
    return () => {
      alive = false;
      window.removeEventListener('pagehide', handlePageHide);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      clearSocket(wsRef.current);
      wsRef.current = null;
    };
  }, [lanConfig.mode, lanConfig.host, connectNonce]);

  // Auto-fade kill feed entries after 3 seconds
  useEffect(() => {
    if (killFeed.length === 0) return;
    const t = window.setInterval(() => {
      const cutoff = Date.now() - 3000;
      setKillFeed((prev) => {
        const next = prev.filter((k) => k.timestamp >= cutoff);
        return next.length === prev.length ? prev : next;
      });
    }, 500);
    return () => clearInterval(t);
  }, [killFeed.length > 0]);

  useEffect(() => {
    if (!hitMarker) return;
    const t = window.setTimeout(() => setHitMarker(null), 220);
    return () => clearTimeout(t);
  }, [hitMarker]);

  useEffect(() => {
    if (!damageFlash) return;
    const t = window.setTimeout(() => setDamageFlash(null), 320);
    return () => clearTimeout(t);
  }, [damageFlash]);

  useEffect(() => {
    if (!pickupToast) return;
    const t = window.setTimeout(() => setPickupToast(null), 2800);
    return () => clearTimeout(t);
  }, [pickupToast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === settingsRef.current.keybinds.scoreboard &&
        roomRef.current &&
        roomRef.current.status !== 'lobby'
      ) {
        e.preventDefault();
        setShowScoreboard(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === settingsRef.current.keybinds.scoreboard) {
        setShowScoreboard(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handleToggleMute = () => {
    const next = !muted;
    soundEngine.muted = next;
    setMuted(next);
  };

  const handleToggleDefaultAim = () => {
    setSettings((prev) => {
      const nextVal = !prev.defaultAim;
      engineRef.current?.setDefaultAim(nextVal);
      setHud((h) => ({ ...h, defaultAimEnabled: nextVal }));
      return { ...prev, defaultAim: nextVal };
    });
  };

  const handleToggleJoystick = () => {
    setSettings((prev) => {
      const nextVal = !prev.joystickEnabled;
      if (!nextVal) {
        engineRef.current?.setVirtualJoystick(0, 0);
        engineRef.current?.setVirtualFiring(false);
        engineRef.current?.setVirtualAds(false);
        setVirtualAds(false);
      }
      return { ...prev, joystickEnabled: nextVal };
    });
  };

  const handleSetControlMode = (mode: ControlMode) => {
    setSettings((prev) => {
      const next = applyControlModePreset(prev, mode);
      engineRef.current?.setDefaultAim(next.defaultAim);
      setHud((h) => ({ ...h, defaultAimEnabled: next.defaultAim }));
      return next;
    });
    engineRef.current?.setVirtualJoystick(0, 0);
    engineRef.current?.setVirtualFiring(false);
    engineRef.current?.setVirtualAds(false);
    engineRef.current?.setVirtualReviving(false);
    setVirtualAds(false);
    if (mode === 'phone') {
      void enterFullscreen(true);
    }
  };

  const handleToggleAutoFire = () => {
    setSettings((prev) => ({ ...prev, autoFireOnLock: !prev.autoFireOnLock }));
  };

  const handleToggleFullscreen = async () => {
    const wasActive = isFullscreenActive();
    const nowActive = await toggleFullscreen(settingsRef.current.controlMode === 'phone');
    setIsFullscreen(nowActive);
    // If the user tried to ENTER fullscreen on a phone browser and it failed
    // (e.g. iOS Safari or embedded WebView), show the Home Screen install guide.
    if (!wasActive && !nowActive && settingsRef.current.controlMode === 'phone') {
      setFullscreenGuideOpen(true);
    }
  };

  const handleInstallApp = async () => {
    if (isInstallable) {
      await install();
    } else {
      setFullscreenGuideOpen(true);
    }
  };

  const handlePauseMatch = () => {
    engineRef.current?.setVirtualJoystick(0, 0);
    engineRef.current?.setVirtualFiring(false);
    engineRef.current?.setVirtualReviving(false);
    setPaused(true);
    if (survivalActiveRef.current) {
      engineRef.current?.setSurvivalPaused(true);
    }
  };

  const handleLockPointer = () => {
    setPaused(false);
    if (survivalActiveRef.current) {
      engineRef.current?.setSurvivalPaused(false);
    }
    engineRef.current?.requestPointerLock();
  };

  const handleUnlockPointer = () => {
    engineRef.current?.exitPointerLock();
  };

  const handleSelectWeapon = (wId: WeaponId) => {
    setSelectedWeapon(wId);
    engineRef.current?.setPrimaryWeapon(wId);
  };

  const handleSelectCamo = (camoId: CamoId) => {
    setProgression((prev) => {
      const next = { ...prev, selectedCamo: camoId };
      saveProgression(next);
      return next;
    });
    engineRef.current?.setCamo(camoId);
  };

  const handleSelectReticle = (reticleId: ReticleId) => {
    setProgression((prev) => {
      const next = { ...prev, selectedReticle: reticleId };
      saveProgression(next);
      return next;
    });
  };

  const handleStartSurvival = () => {
    setErrorMsg(null);
    setPaused(false);
    setVirtualAds(false);
    setKillFeed([]);
    setLastReward(null);
    survivalRewardedRef.current = false;
    survivalActiveRef.current = true;
    if (settingsRef.current.controlMode === 'phone') {
      void enterFullscreen(true);
    }
    engineRef.current?.startSurvival(selectedWeapon, difficulty, selectedSidearm, soloMapId);
  };

  const handleExitSurvival = () => {
    survivalActiveRef.current = false;
    setSurvival(null);
    setPaused(false);
    setVirtualAds(false);
    setKillFeed([]);
    engineRef.current?.stopSurvival();
  };

  const handleCreateRoom = (roomName: string, settings: Partial<RoomSettings>) => {
    setErrorMsg(null);
    if (settingsRef.current.controlMode === 'phone') {
      void enterFullscreen(true);
    }
    sendMsg({
      type: 'room:create',
      playerName: playerName.trim() || 'Soldier',
      roomName,
      weaponId: selectedWeapon,
      skinVariant: Math.floor(Math.random() * 4),
      avatarUrl: profile.avatarUrl ?? undefined,
      sessionToken: sessionTokenRef.current,
      settings,
    });
  };

  const handleJoinRoom = (code: string) => {
    setErrorMsg(null);
    if (settingsRef.current.controlMode === 'phone') {
      void enterFullscreen(true);
    }
    sendMsg({
      type: 'room:join',
      code,
      playerName: playerName.trim() || 'Soldier',
      weaponId: selectedWeapon,
      skinVariant: Math.floor(Math.random() * 4),
      avatarUrl: profile.avatarUrl ?? undefined,
      sessionToken: sessionTokenRef.current,
    });
  };

  const handleLeaveRoom = () => {
    engineRef.current?.exitPointerLock();
    engineRef.current?.syncRoomState(null, null);
    roomRef.current = null;
    setRoom(null);
    setPaused(false);
    sendMsg({ type: 'room:leave' });
  };

  const handlePreviewMap = (mapId: MapId) => {
    engineRef.current?.loadMap(mapId);
  };

  const inActiveMatch =
    room !== null &&
    (room.status === 'countdown' || room.status === 'playing' || room.status === 'round_end');

  const meObj = room?.players.find((p) => p.id === youId);
  const meActiveInWorld = Boolean(meObj?.alive || meObj?.downed);
  const nearDownedTeammate = Boolean(
    room?.settings.mode === 'coop' &&
      meObj?.alive &&
      !meObj?.downed &&
      room.players.some(
        (p) => p.id !== youId && p.downed && Math.hypot(p.x - meObj.x, p.z - meObj.z) <= 2.85
      )
  );
  const isPhoneMode = settings.controlMode === 'phone';
  const virtualControlsActive =
    !paused &&
    !settingsOpen &&
    (isPhoneMode || (settings.joystickEnabled && !hud.pointerLocked)) &&
    ((Boolean(survival?.active) && !survival?.gameOver) ||
      (Boolean(room) && room?.status === 'playing' && meActiveInWorld));

  const showInstallButton = !isInstalled && (isInstallable || isIOS || isPhoneMode);

  useEffect(() => {
    if (!user) return;
    const savedProfile = loadProfile();
    const authName = (
      savedProfile.callsign !== 'Soldier'
        ? savedProfile.callsign
        : user.displayName || user.email?.split('@')[0] || ''
    )
      .trim()
      .slice(0, 18);
    if (authName) {
      setPlayerName(authName);
      setProfile({ callsign: authName, avatarUrl: savedProfile.avatarUrl });
      try {
        localStorage.setItem('blockops_name', authName);
      } catch {
        // ignore storage errors
      }
    }
  }, [user]);

  const handleLogout = useCallback(async () => {
    if ((room || survival?.active) && !window.confirm('Leave current match and log out?')) {
      return;
    }
    if (room && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'room:leave' }));
    }
    if (survival?.active) {
      engineRef.current?.stopSurvival();
      setSurvival(null);
    }
    setRoom(null);
    await logout();
  }, [logout, room, survival?.active]);

  return (
    <div className="fixed inset-0 h-dvh w-full overflow-hidden bg-[#0b0f17]">
      {/* Isolated Three.js Canvas Mount */}
      <div ref={canvasContainerRef} className="absolute inset-0 h-full w-full" />

      {authLoading ? (
        <div className="relative z-20 flex h-dvh w-full items-center justify-center bg-[#0b0f17]/90">
          <div className="flex flex-col items-center gap-3">
            <div className="h-9 w-9 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-300">
              Verifying Soldier Profile...
            </p>
          </div>
        </div>
      ) : !user ? (
        <AuthScreen />
      ) : (
        <>

      {/* Subtle Raycast-Occluded Golden-Hour Sun Flare & Diagonal God-Ray Shafts */}
      {sunFlare.visible && (settings.shaderLevel ?? 'high') === 'high' && !paused && !hudEditorOpen && (
        <div
          className="pointer-events-none fixed inset-0 z-[2] overflow-hidden transition-opacity duration-150"
          style={{ opacity: Math.min(0.65, sunFlare.intensity * 0.65) }}
          aria-hidden="true"
        >
          <div
            style={{
              position: 'absolute',
              left: `${sunFlare.xPct}%`,
              top: `${sunFlare.yPct}%`,
              width: 380,
              height: 380,
              transform: 'translate(-50%, -50%)',
              background:
                'radial-gradient(circle, rgba(255,244,210,0.48) 0%, rgba(255,210,140,0.20) 32%, rgba(255,190,110,0) 70%)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: `${sunFlare.xPct}%`,
              top: `${sunFlare.yPct}%`,
              width: 520,
              height: 110,
              transform: 'translate(-20%, -50%) rotate(28deg)',
              transformOrigin: 'left center',
              background:
                'linear-gradient(90deg, rgba(255,236,185,0.22) 0%, rgba(255,220,160,0.08) 55%, rgba(255,220,160,0) 100%)',
            }}
          />
        </div>
      )}

      {/* Dynamic Floating Joystick, Drag Look, Fire Drag-Aim & Custom CoD Mobile Buttons */}
      <VirtualControls
        active={virtualControlsActive && !hudEditorOpen}
        phoneMode={isPhoneMode}
        autoFireOnLock={settings.autoFireOnLock}
        buttonScale={settings.mobileButtonScale}
        leftFireEnabled={settings.mobileLeftFire}
        hapticsEnabled={settings.hapticsEnabled}
        hudLayout={hudLayout}
        adsActive={virtualAds}
        crouching={hud.crouching}
        targetLocked={hud.targetLocked}
        dashCooldownRatio={hud.dashCooldownRatio}
        nearDownedTeammate={nearDownedTeammate}
        keybinds={settings.keybinds}
        showKeyHints={settings.showKeyHints}
        activeSlot={hud.activeSlot}
        onJoystickMove={(x, y) => engineRef.current?.setVirtualJoystick(x, y)}
        onLookDelta={(dx, dy, fromFireDrag) =>
          engineRef.current?.applyLookDelta(dx, dy, fromFireDrag)
        }
        onFireChange={(firing) => engineRef.current?.setVirtualFiring(firing)}
        onAdsChange={(ads) => {
          setVirtualAds(ads);
          engineRef.current?.setVirtualAds(ads);
        }}
        onReviveChange={(reviving) => engineRef.current?.setVirtualReviving(reviving)}
        onJump={() => engineRef.current?.triggerJump()}
        onDash={() => engineRef.current?.triggerDash()}
        onReload={() => engineRef.current?.triggerReload()}
        onCrouch={() => engineRef.current?.toggleCrouch()}
        onSwitchWeapon={(slot) => engineRef.current?.switchWeaponSlot(slot)}
      />

      {/* Home / Mode Select / Single & Multi Setup */}
      {!room && !survival?.active && (
        <TitleScreen
          connected={connected}
          playerName={playerName}
          setPlayerName={setPlayerName}
          avatarUrl={profile.avatarUrl}
          onOpenProfile={() => setProfileOpen(true)}
          authEmail={user.email ?? undefined}
          onLogout={handleLogout}
          selectedWeapon={selectedWeapon}
          setSelectedWeapon={handleSelectWeapon}
          initialJoinCode={initialRoomParam}
          rooms={rooms}
          selectedSidearm={selectedSidearm}
          setSelectedSidearm={(s) => {
            setSelectedSidearm(s);
            engineRef.current?.setSidearmWeapon(s);
          }}
          difficulty={difficulty}
          setDifficulty={(d) => {
            setDifficulty(d);
            engineRef.current?.setSurvivalDifficulty(d);
            try {
              localStorage.setItem('blockops_difficulty_v1', d);
            } catch {
              // ignore storage errors
            }
          }}
          soloMapId={soloMapId}
          setSoloMapId={(nextMap) => {
            setSoloMapId(nextMap);
            try {
              localStorage.setItem('blockops_solo_map_v1', nextMap);
            } catch {
              // ignore storage errors
            }
            if (nextMap !== 'random') {
              engineRef.current?.loadMap(nextMap);
            }
          }}
          errorMsg={errorMsg}
          muted={muted}
          bestRank={bestRank}
          bestKills={bestKills}
          progression={progression}
          settings={settings}
          isFullscreen={isFullscreen}
          showInstallButton={showInstallButton}
          isOnline={isOnline}
          serverMode={lanConfig.mode}
          lanHost={lanConfig.host}
          lanInfo={lanInfo}
          onChangeServerMode={(nextMode: ServerMode) => {
            setRooms([]);
            setErrorMsg(null);
            setConnected(false);
            setLanConfig((prev) => ({ ...prev, mode: nextMode }));
            setConnectNonce((n) => n + 1);
          }}
          onConnectLanHost={(rawHost: string) => {
            const normalized = normalizeLanHost(rawHost);
            setRooms([]);
            setErrorMsg(null);
            setConnected(false);
            setLanConfig({ mode: 'lan', host: normalized });
            setConnectNonce((n) => n + 1);
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onSetControlMode={handleSetControlMode}
          onToggleFullscreen={handleToggleFullscreen}
          onInstallApp={handleInstallApp}
          onToggleMute={handleToggleMute}
          onRefreshRooms={() => sendMsg({ type: 'room:list' })}
          onStartSurvival={handleStartSurvival}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onPreviewMap={handlePreviewMap}
        />
      )}

      {/* Single Player Survival HUD */}
      {survival?.active && (
        <SurvivalHud
          survival={survival}
          hud={hud}
          hudLayout={hudLayout}
          minimapRef={minimapRef}
          killFeed={killFeed}
          hitMarker={hitMarker}
          damageFlash={damageFlash}
          paused={paused}
          muted={muted}
          joystickEnabled={settings.joystickEnabled}
          isFullscreen={isFullscreen}
          settings={settings}
          selectedReticle={progression.selectedReticle}
          lastReward={lastReward}
          onToggleMute={handleToggleMute}
          onToggleDefaultAim={handleToggleDefaultAim}
          onToggleAutoFire={handleToggleAutoFire}
          onToggleJoystick={handleToggleJoystick}
          onSetControlMode={handleSetControlMode}
          onToggleFullscreen={handleToggleFullscreen}
          onLockPointer={handleLockPointer}
          onUnlockPointer={handleUnlockPointer}
          onOpenSettings={() => setSettingsOpen(true)}
          onPause={handlePauseMatch}
          onResume={() => {
            setPaused(false);
            engineRef.current?.setSurvivalPaused(false);
          }}
          onSwitchWeapon={(slot) => engineRef.current?.switchWeaponSlot(slot)}
          onRestart={handleStartSurvival}
          onExit={handleExitSurvival}
        />
      )}

      {/* Multiplayer Room Lobby */}
      {room && room.status === 'lobby' && youId && (
        <RoomLobby
          room={room}
          youId={youId}
          chatMessages={chatMessages}
          errorMsg={errorMsg}
          onLeave={handleLeaveRoom}
          onStart={() => sendMsg({ type: 'room:start' })}
          onSetTeam={(team: TeamId) => sendMsg({ type: 'room:set_team', team })}
          onSetWeapon={(weaponId: WeaponId) => {
            handleSelectWeapon(weaponId);
            sendMsg({ type: 'room:set_loadout', primaryGun: weaponId });
          }}
          selectedSidearm={selectedSidearm}
          onSetSidearm={(s: WeaponId) => {
            setSelectedSidearm(s);
            engineRef.current?.setSidearmWeapon(s);
            sendMsg({ type: 'room:set_loadout', secondaryGun: s });
          }}
          onToggleReady={(ready: boolean) => {
            sendMsg({ type: 'room:set_loadout', ready });
          }}
          onUpdateSettings={(nextSettings) => sendMsg({ type: 'room:update_settings', settings: nextSettings })}
          onVoteMap={(mapId) => sendMsg({ type: 'room:vote_map', mapId })}
          onRerollVotes={() => sendMsg({ type: 'room:reroll_votes' })}
          onSendChat={(text) => sendMsg({ type: 'chat:send', text })}
        />
      )}

      {/* Multiplayer Match HUD */}
      {room && inActiveMatch && youId && (
        <GameHud
          room={room}
          youId={youId}
          hud={hud}
          hudLayout={hudLayout}
          minimapRef={minimapRef}
          killFeed={killFeed}
          hitMarker={hitMarker}
          damageFlash={damageFlash}
          paused={paused}
          showScoreboard={showScoreboard}
          muted={muted}
          reconnecting={reconnecting}
          latencyMs={latencyMs}
          joystickEnabled={settings.joystickEnabled}
          isFullscreen={isFullscreen}
          settings={settings}
          selectedReticle={progression.selectedReticle}
          pickupToast={pickupToast}
          lastReward={lastReward}
          onToggleMute={handleToggleMute}
          onToggleDefaultAim={handleToggleDefaultAim}
          onToggleAutoFire={handleToggleAutoFire}
          onToggleJoystick={handleToggleJoystick}
          onSetControlMode={handleSetControlMode}
          onToggleFullscreen={handleToggleFullscreen}
          onLockPointer={handleLockPointer}
          onUnlockPointer={handleUnlockPointer}
          onOpenSettings={() => setSettingsOpen(true)}
          onPause={handlePauseMatch}
          onResume={() => {
            setPaused(false);
          }}
          onSwitchWeapon={(slot) => engineRef.current?.switchWeaponSlot(slot)}
          onRematch={() => sendMsg({ type: 'room:rematch' })}
          onLeaveRoom={handleLeaveRoom}
        />
      )}

      {/* Global Settings Modal (Sensitivity, Ultra Shader HD, FPS, Camos, Editable Keybinds) */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        progression={progression}
        onSelectCamo={handleSelectCamo}
        onSelectReticle={handleSelectReticle}
        onUpdate={setSettings}
        onClose={() => setSettingsOpen(false)}
        onRebindListeningChange={(listening) => engineRef.current?.setRebindListening(listening)}
        onOpenHudEditor={() => setHudEditorOpen(true)}
      />

      {/* Call of Duty Mobile-style Touch HUD Layout Editor */}
      <HudEditorModal
        open={hudEditorOpen}
        layout={hudLayout}
        onSave={(next) => {
          saveHudLayout(next);
          setHudLayout(next);
          setHudEditorOpen(false);
        }}
        onCancel={() => setHudEditorOpen(false)}
      />

      <ProfileModal
        open={profileOpen}
        profile={profile}
        authEmail={user.email ?? undefined}
        progression={progression}
        onSave={(next) => {
          setProfile(next);
          saveProfile(next);
          setPlayerName(next.callsign);
          try {
            localStorage.setItem('blockops_name', next.callsign);
          } catch {
            // ignore storage errors
          }
          if (room && wsRef.current?.readyState === WebSocket.OPEN) {
            sendMsg({
              type: 'room:set_profile',
              playerName: next.callsign,
              avatarUrl: next.avatarUrl,
            });
          }
        }}
        onClose={() => setProfileOpen(false)}
      />

      {/* Fullscreen & Add-to-Home-Screen Guide for Phone Browsers */}
      <FullscreenGuideModal
        open={fullscreenGuideOpen}
        isIOS={isIOS}
        isInstallable={isInstallable}
        onInstall={install}
        onRetryFullscreen={async () => {
          const ok = await enterFullscreen(true);
          setIsFullscreen(ok);
          if (ok) setFullscreenGuideOpen(false);
        }}
        onClose={() => setFullscreenGuideOpen(false)}
      />
      {/* Offline Indicator — reassures player that Solo & Hotspot LAN work without internet */}
      {!isOnline && !room && !survival?.active && (
        <div className="pointer-events-none fixed bottom-3 left-3 z-50 flex items-center gap-2 rounded-lg border border-amber-400/50 bg-[#0b0f17]/92 px-3 py-1.5 text-[11px] font-semibold text-amber-200 shadow-lg">
          <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />
          <span>Offline Mode · Solo &amp; Hotspot LAN Ready</span>
        </div>
      )}
        </>
      )}
    </div>
  );
}
