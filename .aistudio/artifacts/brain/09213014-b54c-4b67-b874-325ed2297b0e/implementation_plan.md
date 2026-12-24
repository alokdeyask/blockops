# BlockOps: Simple Menu, Single Player Survival & Squad Multiplayer

Streamline the entire user interface so everything fits cleanly within one viewport without scrolling, introduce a wave-based **Single Player Survival Mode** with 45-second rank-up progression and milestone **Boss Waves every 3 ranks**, and simplify **Multiplayer** into a fast **Name -> Gun -> Create/Join Room** flow with auto-balanced **Solo, Duo, and Squad** modes.

---

### User Review & Confirmed Decisions

> [!IMPORTANT]
> These design choices were confirmed during clarification and govern the implementation:

- **Confirmed Decision 1 (Survival Timer & Healing)**: Each rank in Single Player Survival lasts **45 seconds**. Surviving the timer triggers a **Rank Up** and restores the player to **full 200 HP** (plus fresh ammo resupply).
- **Confirmed Decision 2 (Milestone Bosses)**: Every **3 ranks** (Rank 3, 6, 9, 12, ...) triggers a **Boss Wave** featuring a larger, heavy-armored voxel boss armed with escalating badass weapons (Hellfire Minigun, Doom Cannon Rocket Launcher, Plasma Railgun).
- **Confirmed Decision 3 (Multiplayer Team Structure)**: Rooms support **Solo (Free-For-All)**, **Duo**, and **Squad** modes with **automatic team balancing** based on the current player count.

---

### 1. Overview & Core Concept

- **What It Does**:
  - **Clean Mode Selector Home**: Opens straight into a full-viewport live 3D Minecraft-style arena flyover with just two crisp action cards: **Single Player** (Survival Mode) and **Multiplayer** (Friend Rooms).
  - **Single Player Survival**: Drops the player into a randomly chosen voxel stage map (including new arena layouts) with **200 HP**. Random voxel enemies spawn continuously and hunt the player. Every 45 seconds survived advances the player's **Rank**, rotates/escalates enemy speed, accuracy, and weapon tiers, heals the player back to 200 HP, and unleashes heavy Bosses every 3rd rank. Best rank and total kills save locally in the browser.
  - **Streamlined Multiplayer**: Clicking **Multiplayer** opens a single, non-scrolling screen where you enter your **Callsign**, pick your **Weapon**, choose **Solo / Duo / Squad** format, and either **Create Room** or **Join Room** by code or open list. Teams auto-balance automatically when players join Duo or Squad matches.
- **Target Audience**: Players wanting instant CoD-style shooting inside a blocky Minecraft-inspired 3D world—either solo survival grinding against bosses or fast custom rooms with friends.
- **Key Value**: Eliminates menu crowding and scrollbars on laptop/desktop screens while adding deep single-player replayability.

---

### 2. User Experience & Visual Design

- **Zero-Scroll Viewport Layout**:
  - Every pre-game screen uses strict full-viewport framing (`h-screen overflow-hidden`) with generous breathing room so nothing ever clips or requires vertical scrolling at `1280x720` or `1440x900`.

```
┌──────────────────────────────────────────────────────────────────────┐
│  BLOCKOPS                                              [ Audio On ]  │
│                                                                      │
│            ┌────────────────────┐  ┌────────────────────┐            │
│            │   SINGLE PLAYER    │  │    MULTIPLAYER     │            │
│            │   Survival Mode    │  │  Custom Rooms      │            │
│            │                    │  │                    │            │
│            │  Survive 45s Waves │  │  Solo / Duo / Squad│            │
│            │  Bosses Every 3 Rk │  │  Friends & Invites │            │
│            │                    │  │                    │            │
│            │  [ Play Survival ] │  │  [ Enter Online ]  │            │
│            └────────────────────┘  └────────────────────┘            │
│                                                                      │
│  WASD Move · Shift Sprint · Space Jump · Click Shoot · Right-Click   │
└──────────────────────────────────────────────────────────────────────┘
```

- **Multiplayer Flow (Simple, Compact Single Screen)**:

```
┌──────────────────────────────────────────────────────────────────────┐
│  [ ← Back ]    MULTIPLAYER SETUP                      [ Audio On ]   │
│                                                                      │
│  1. Callsign: [ Soldier Name ]     2. Format: [ Solo | Duo | Squad ] │
│                                                                      │
│  3. Select Gun:  [M4A1]  [AK-47]  [MP5]  [AWP]  [M870]               │
│                                                                      │
│  ┌─────────────────────────────┐  ┌───────────────────────────────┐  │
│  │ CREATE ROOM                 │  │ JOIN ROOM                     │  │
│  │ Map: [ Outpost | Stronghold]│  │ Code: [ ______ ] [ Join ]     │  │
│  │ Bots: [ 0..5 ]  [ Create ]  │  │ Open Rooms List (compact)     │  │
│  └─────────────────────────────┘  └───────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
```

- **Single Player Setup & In-Game Survival HUD**:
  - Clicking **Single Player** lets the player pick their starting gun (or click **Drop In** immediately with their selected gun) and loads a random voxel stage map.
  - **Survival HUD**: Adds a clean top-center **Rank Badge & 45s Countdown Bar** (`RANK 3 · BOSS WAVE`), active **Boss Health Bar** when a boss is on the field, and a brief celebratory **RANK UP — FULL HEAL +200 HP** banner between waves.
- **Visual Identity & Typography**:
  - Preserves the tactical dark slate (`#0b0f17` / `#0f1623`) + warm amber (`#f59e0b`) accent palette, `Chakra Petch` display headings, `Plus Jakarta Sans` UI copy, and `JetBrains Mono` (`tabular-nums`) for all health, rank, timer, and ammo counters.
  - Strictly zero `backdrop-blur` over WebGL, zero pulsing dots, and zero scrollbars on menus.

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1: Client-Side Single Player Simulation vs Server Loop**
  - *Chosen Approach*: Run Single Player Survival waves inside the local 3D engine loop (reusing the exact same voxel map collision, DDA raycasting, weapon viewmodels, and audio synth), saving Best Rank and Best Kills to `localStorage`.
  - *Why*: Zero network latency, instant start without WebSocket round-trips, works offline, and doesn't consume server memory for solo sessions.
  - *Alternatives Considered*: Hosting solo rooms on the WebSocket server (unnecessary latency and server load for single-player).
- **Decision 2: Distinct Boss Visuals & Heavy Weapons**
  - *Chosen Approach*: Scale milestone bosses to `1.45x` voxel soldier height with glowing crimson/gold armor plates, a dedicated Boss Health Bar in the HUD, and unique heavy weapon behaviors (fast Minigun streams, splash-damage Rocket blasts, high-velocity Railgun beams) telegraphed with distinct audio and muzzle colors.
  - *Why*: Makes every 3rd rank feel genuinely intense and visually unmistakable from standard enemies.
- **Decision 3: Auto-Balanced Solo / Duo / Squad Format**
  - *Chosen Approach*: Replace manual team-only toggles with a clean `Solo` (Free-For-All), `Duo` (2-player squads / 2v2 auto-balanced), or `Squad` (larger balanced teams) format selector. On join and match start, the server automatically balances players across teams while still allowing manual swaps in the lobby if space permits.
  - *Why*: Prevents lopsided 3v1 rooms when friends join quickly and matches the requested Solo / Duo / Squad mental model.

---

### 4. Technical Architecture & Data Strategy

```
┌─────────────────────────────────────────────────────────────────────┐
│                          App Shell (Root)                           │
│   Manages Active Screen: Home | SingleSetup | MultiSetup | Lobby    │
│   Mounts Persistent 3D Voxel Engine Canvas                          │
└──────────────┬───────────────────────────────────────┬──────────────┘
               │                                       │
               ▼                                       ▼
┌──────────────────────────────┐        ┌─────────────────────────────┐
│  Single Player Survival Loop │        │  Multiplayer WS Controller  │
│  - Random Stage Selector     │        │  - Name & Gun Selection     │
│  - 45s Rank Timer & Heal     │        │  - Create / Join Room       │
│  - Escalating Enemy Spawner  │        │  - Solo / Duo / Squad Auto- │
│  - Rank 3/6/9 Boss Weapons   │        │    Balanced Server Rooms    │
│  - localStorage Best Rank    │        │  - 20Hz Authoritative Sync  │
└──────────────┬───────────────┘        └──────────────┬──────────────┘
               │                                       │
               └───────────────────┬───────────────────┘
                                   ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     Shared Voxel World & Combat                     │
│  - Deterministic Voxel Maps (Outpost, Stronghold, + Frost Citadel)  │
│  - 3D DDA Raycasting & Sliding AABB Physics                         │
│  - Multi-Part Minecraft Soldier & Boss Rigs                         │
│  - First-Person Weapons, ADS Zoom, Tracers & Web Audio Synth        │
└─────────────────────────────────────────────────────────────────────┘
```

- **Random Stage Variety**: Expand the deterministic voxel map generator with a third distinct Minecraft-style map (**Frost Citadel** — snow-capped stone towers, ice bridges, and pine trees) alongside **Oakstone Outpost** and **Sandstone Stronghold**, so Single Player Survival stages rotate unpredictably across 3 rich environments.
- **Escalating Enemy & Boss Roster**:
  - *Standard Voxel Enemies*: Scale HP (`100 -> 200+`), movement speed, strafing, and gun tier (`Pistol -> MP5 -> M4A1 -> AK-47 -> AWP`) as Rank climbs.
  - *Milestone Bosses (Ranks 3, 6, 9, ...)*: **Juggernaut Minigunner** (Rank 3, high-ROF Vulcan), **Demolitionist** (Rank 6, explosive voxel Rocket Launcher with splash radius), **Apex Rail-Boss** (Rank 9+, piercing Plasma Railgun + armored guards), cycling and scaling HP/damage infinitely for higher ranks.
- **Interactive State Mapping**:
  - Home buttons (`Single Player`, `Multiplayer`) switch views immediately while the live 3D arena continues orbiting smoothly behind them.
  - Multiplayer `Solo / Duo / Squad` toggle updates the room format and auto-balances teams server-side on join, format change, and match start.
  - Single Player `Drop In` transitions directly into the 3D survival loop, locking the pointer and starting Rank 1's 45-second timer.
