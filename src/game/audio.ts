import { SupplyDropType, WeaponId } from '../shared/types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastPlayedAt: Record<string, number> = {};
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const len = Math.floor(this.ctx.sampleRate * 0.4);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  private canTrigger(channel: string, minGapMs: number): boolean {
    const now = performance.now();
    const prev = this.lastPlayedAt[channel] ?? 0;
    if (now - prev < minGapMs) return false;
    this.lastPlayedAt[channel] = now;
    return true;
  }

  public playGunshot(weaponId: WeaponId, volume = 0.45): void {
    const channel = volume < 0.4 ? 'enemy_shot' : 'player_shot';
    if (!this.canTrigger(channel, volume < 0.4 ? 55 : 24)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.masterGain) return;
    const now = ctx.currentTime;
    const dest = this.masterGain;

    // Quiet Tactical Crossbow twang
    if (weaponId === 'crossbow') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);
      const g = ctx.createGain();
      g.gain.setValueAtTime(volume * 0.45, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g);
      g.connect(dest);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
      osc.start(now);
      osc.stop(now + 0.12);
      return;
    }

    // RPG-7 rocket ignition whoosh + low boom
    if (weaponId === 'rpg7') {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(280, now);
      filter.frequency.exponentialRampToValueAtTime(980, now + 0.16);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.36);
      filter.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(volume * 1.15, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      noise.connect(filter);
      filter.connect(g);
      g.connect(dest);
      noise.onended = () => {
        noise.disconnect();
        filter.disconnect();
        g.disconnect();
      };
      noise.start(now);
      noise.stop(now + 0.39);
      const sub = ctx.createOscillator();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(110, now);
      sub.frequency.exponentialRampToValueAtTime(32, now + 0.28);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(volume * 0.9, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      sub.connect(sg);
      sg.connect(dest);
      sub.onended = () => {
        sub.disconnect();
        sg.disconnect();
      };
      sub.start(now);
      sub.stop(now + 0.31);
      return;
    }

    const isSniper = weaponId === 'awp' || weaponId === 'kar98k' || weaponId === 'barrett';
    const isShotgun =
      weaponId === 'shotgun' ||
      weaponId === 'spas12' ||
      weaponId === 'aa12' ||
      weaponId === 'doublebarrel';
    const isSmg =
      weaponId === 'mp5' ||
      weaponId === 'vector' ||
      weaponId === 'p90' ||
      weaponId === 'mp7' ||
      weaponId === 'uzi' ||
      weaponId === 'bizon' ||
      weaponId === 'glock18';
    const isHeavyHandgun = weaponId === 'deagle' || weaponId === 'magnum';
    const isLmg = weaponId === 'm249' || weaponId === 'pkm' || weaponId === 'rpd';
    const isPlasma = weaponId === 'plasma';

    // Layer 1: Mid crack/snap noise burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq = isPlasma
      ? 1920
      : weaponId === 'barrett'
        ? 440
        : isSniper
          ? 600
          : weaponId === 'doublebarrel'
            ? 460
            : isShotgun
              ? 540
              : isHeavyHandgun
                ? 680
                : isLmg
                  ? weaponId === 'pkm'
                    ? 740
                    : 880
                  : weaponId === 'scarh' || weaponId === 'ak47' || weaponId === 'sks'
                    ? 800
                    : weaponId === 'vector' || weaponId === 'mp7' || weaponId === 'glock18'
                      ? 1720
                      : isSmg
                        ? 1480
                        : 1120;
    filter.frequency.setValueAtTime(baseFreq, now);
    filter.frequency.exponentialRampToValueAtTime(isPlasma ? 420 : 165, now + 0.14);
    filter.Q.value = isPlasma ? 2.4 : isHeavyHandgun || isSniper ? 1.35 : 0.9;

    const gain = ctx.createGain();
    const dur =
      weaponId === 'barrett'
        ? 0.36
        : isSniper
          ? 0.3
          : weaponId === 'doublebarrel'
            ? 0.29
            : isShotgun
              ? 0.24
              : isHeavyHandgun
                ? 0.21
                : isLmg
                  ? 0.16
                  : weaponId === 'vector' || weaponId === 'mp7'
                    ? 0.08
                    : isSmg
                      ? 0.095
                      : 0.14;
    const volScale =
      weaponId === 'barrett' || weaponId === 'doublebarrel'
        ? 1.25
        : isHeavyHandgun
          ? 1.12
          : isSmg
            ? 0.86
            : 1.0;
    gain.gain.setValueAtTime(volume * volScale, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    noise.onended = () => {
      noise.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    noise.start(now);
    noise.stop(now + dur);

    // Layer 2: Low-end sub-thump punch
    const osc = ctx.createOscillator();
    osc.type = isSniper || isPlasma ? 'sawtooth' : 'triangle';
    const subFreq = isPlasma
      ? 780
      : weaponId === 'barrett'
        ? 112
        : isSniper
          ? 135
          : isShotgun
            ? 128
            : isHeavyHandgun
              ? 150
              : isLmg
                ? 155
                : isSmg
                  ? 215
                  : 175;
    osc.frequency.setValueAtTime(subFreq, now);
    osc.frequency.exponentialRampToValueAtTime(isPlasma ? 185 : 34, now + (isSniper ? 0.14 : 0.09));

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(volume * (isSniper || isShotgun ? 0.92 : 0.72), now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + (isSniper ? 0.16 : 0.1));
    osc.connect(oscGain);
    oscGain.connect(dest);
    osc.onended = () => {
      osc.disconnect();
      oscGain.disconnect();
    };
    osc.start(now);
    osc.stop(now + (isSniper ? 0.17 : 0.11));

    // Layer 3: Subtle metallic bolt clink
    if (!isPlasma && volume >= 0.4) {
      const boltOsc = ctx.createOscillator();
      boltOsc.type = 'square';
      boltOsc.frequency.setValueAtTime(isSmg ? 2800 : 2100, now + 0.018);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(volume * 0.06, now + 0.018);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      boltOsc.connect(bg);
      bg.connect(dest);
      boltOsc.onended = () => {
        boltOsc.disconnect();
        bg.disconnect();
      };
      boltOsc.start(now + 0.018);
      boltOsc.stop(now + 0.044);
    }

    // Layer 4: Distant echo tail for Snipers & Heavy Handguns
    if ((isSniper || weaponId === 'magnum' || weaponId === 'deagle') && volume >= 0.4) {
      const echo = ctx.createBufferSource();
      echo.buffer = this.noiseBuffer;
      const ef = ctx.createBiquadFilter();
      ef.type = 'lowpass';
      ef.frequency.setValueAtTime(520, now + 0.12);
      const eg = ctx.createGain();
      eg.gain.setValueAtTime(volume * 0.22, now + 0.12);
      eg.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      echo.connect(ef);
      ef.connect(eg);
      eg.connect(dest);
      echo.onended = () => {
        echo.disconnect();
        ef.disconnect();
        eg.disconnect();
      };
      echo.start(now + 0.12);
      echo.stop(now + 0.44);
    }

    // Layer 5: Crisp shotgun pump rack (ch-chk!) on pump shotguns
    if ((weaponId === 'shotgun' || weaponId === 'spas12') && volume >= 0.4) {
      [0.2, 0.31].forEach((offset, idx) => {
        const rack = ctx.createBufferSource();
        rack.buffer = this.noiseBuffer!;
        const rf = ctx.createBiquadFilter();
        rf.type = 'bandpass';
        rf.frequency.value = idx === 0 ? 1350 : 1850;
        rf.Q.value = 2.0;
        const rg = ctx.createGain();
        rg.gain.setValueAtTime(volume * 0.24, now + offset);
        rg.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.055);
        rack.connect(rf);
        rf.connect(rg);
        rg.connect(dest);
        rack.onended = () => {
          rack.disconnect();
          rf.disconnect();
          rg.disconnect();
        };
        rack.start(now + offset);
        rack.stop(now + offset + 0.06);
      });
    }
  }

  public playCreeperHiss(): void {
    if (!this.canTrigger('hiss', 450)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.masterGain) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(4800, now + 0.36);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.02, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      g.disconnect();
    };
    src.start(now);
    src.stop(now + 0.45);
  }

  public playExplosion(): void {
    if (!this.canTrigger('boom', 120)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.masterGain) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + 0.38);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.55, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      g.disconnect();
    };
    src.start(now);
    src.stop(now + 0.45);
  }

  public playArrowShoot(): void {
    if (!this.canTrigger('arrow', 140)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playTeleport(): void {
    if (!this.canTrigger('tp', 160)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.24);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playWitherShoot(): void {
    if (!this.canTrigger('wither', 180)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.22);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playDragonBreath(): void {
    if (!this.canTrigger('dragon', 380)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.masterGain) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.36);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      g.disconnect();
    };
    src.start(now);
    src.stop(now + 0.42);
  }

  public playHitmarker(headshot: boolean): void {
    if (!this.canTrigger('hit', 35)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = headshot ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(headshot ? 1950 : 1100, now);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 2600 : 720, now + 0.055);

    const g = ctx.createGain();
    g.gain.setValueAtTime(headshot ? 0.32 : 0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playReload(): void {
    if (!this.canTrigger('reload', 150)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const dest = this.masterGain;

    // 3-stage reload foley: mag release clack -> fresh mag seat -> metallic bolt rack
    const stages = [
      { offset: 0, freq: 340, end: 180, vol: 0.14 },
      { offset: 0.34, freq: 480, end: 260, vol: 0.16 },
      { offset: 0.62, freq: 1120, end: 520, vol: 0.12 },
    ];
    stages.forEach((st) => {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(st.freq, now + st.offset);
      osc.frequency.exponentialRampToValueAtTime(st.end, now + st.offset + 0.055);
      const g = ctx.createGain();
      g.gain.setValueAtTime(st.vol, now + st.offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + st.offset + 0.06);
      osc.connect(g);
      g.connect(dest);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
      osc.start(now + st.offset);
      osc.stop(now + st.offset + 0.065);
    });
  }

  public playDryFire(): void {
    if (!this.canTrigger('dry', 90)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(600, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.035);
  }

  public playFootstep(): void {
    if (!this.canTrigger('step', 180)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.masterGain) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      g.disconnect();
    };
    src.start(now);
    src.stop(now + 0.065);
  }

  public playDamageTaken(): void {
    if (!this.canTrigger('dmg', 75)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playRoundWin(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const dest = this.masterGain;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.16, now + idx * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.35);
      osc.connect(g);
      g.connect(dest);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.36);
    });
  }

  public playPickup(type: SupplyDropType): void {
    if (!this.canTrigger('pickup', 80)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const dest = this.masterGain;
    const notes =
      type === 'health'
        ? [523.25, 659.25]
        : type === 'shield'
          ? [587.33, 880]
          : [440, 659.25, 987.77];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = type === 'shield' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, now + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.18);
      osc.connect(g);
      g.connect(dest);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.19);
    });
  }

  public playDash(): void {
    if (!this.canTrigger('dash', 120)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.masterGain) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.16);
    filter.Q.value = 1.4;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      g.disconnect();
    };
    src.start(now);
    src.stop(now + 0.18);
  }

  public playBossAlert(): void {
    if (!this.canTrigger('boss_alert', 500)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const dest = this.masterGain;
    [0, 0.22].forEach((offset) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now + offset);
      osc.frequency.linearRampToValueAtTime(110, now + offset + 0.18);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.2);
      osc.connect(g);
      g.connect(dest);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
      osc.start(now + offset);
      osc.stop(now + offset + 0.21);
    });
  }

  public playTelegraph(): void {
    if (!this.canTrigger('telegraph', 350)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1240, now + 0.28);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.31);
  }
}

export const soundEngine = new SoundEngine();
