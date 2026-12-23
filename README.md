# IRIS BOMBER

A retro 1990s-arcade-inspired 2D multiplayer bomb battle game built with **TypeScript, React, Vite, HTML5 Canvas, Node.js, Socket.IO, and SQLite** (PostgreSQL-ready).

## Features

- **Game Modes**:
  - **Single Player**: Play against 1–7 AI bots with Easy, Normal, and Hard difficulties.
  - **Free For All**: 4-player and 8-player arenas.
  - **Team Battle**: 2v2 and 4v4 Red vs. Blue battles with friendly fire disabled by default.
- **4 Selectable Maps (+ Random Map)**:
  - **Emerald Forest**: Lush meadows, timber walls, and wooden supply crates.
  - **Sunstone Desert**: Warm canyon sands, sandstone pillars, and cactus rocks.
  - **Crystal Ice World**: Snowfields with slippery frozen floor patches.
  - **Magma Volcano**: Obsidian fortresses with periodic erupting lava vents.
- **Complete Bomb & Power-Up System**:
  - Grid-based bomb placement with 2.5-second default timer, chain reactions, cross explosions, bomb kicking, and manual remote detonation.
  - All 8 balanced power-ups: **Speed Boots**, **Bomb Up**, **Fire Up**, **Bomb Kick**, **Aegis Shield**, **Remote Trigger**, **Nova Max Fire**, and **Extra Heart**.
- **10 Original Characters & Cosmetic Customization**:
  - 10 balanced heroes (`Iris`, `Blaze`, `Aqua`, `Moss`, `Volt`, `Nova`, `Frost`, `Kiko`, `Rex`, `Zara`) with animated idle, walking, bomb-drop, defeat, and victory animations.
  - 8 purely cosmetic categories: Hats, Glasses, Clothing, Shoes, Accessories, Bomb Skins, Explosion Skins, and Victory Effects with live preview.
- **Guest Mode & Account System**:
  - Instant Guest Trial Mode saved locally in the browser.
  - Account Registration & Login with salted `scrypt` password hashing, signed session tokens, and SQLite persistence (`IDatabase` interface designed for PostgreSQL migration).
- **Authoritative Online Multiplayer**:
  - Create public or password-protected rooms, share 6-character invite codes, browse active rooms, toggle ready/teams, backfill with AI bots, and run authoritative 60Hz server-side game simulation over Socket.IO.
- **Procedural Arcade Sound Effects**:
  - Built-in Web Audio API sound effects for bombs, kicks, explosions, pickups, defeat, victory, and menu interactions.

---

## Project Structure

```text
IRIS BOMBER/
├── shared/     # Shared TypeScript types, constants, map generator, AI, & GameEngine
├── client/     # React + Vite + HTML5 Canvas renderer, UI menus, & Web Audio SFX
├── server/     # Node.js + Express + Socket.IO authoritative server + SQLite DB
└── package.json
```

---

## Prerequisites

- **Node.js v22.5+** (uses Node's built-in `node:sqlite` — no C++ build tools required on Windows).
- **npm v10+**.

---

## Installation

From the project root folder:

```bash
npm install
```

---

## Running the Development Server

Start both the **Node.js + Socket.IO backend** (`http://localhost:3001`) and the **Vite React frontend** (`http://localhost:5173`) together:

```bash
npm run dev
```

Then open your browser to:

**`http://localhost:5173`**

You can also run them separately if desired:
- Backend only: `npm run dev:server`
- Frontend only: `npm run dev:client`

---

## Building & Running for Production

Build `shared`, `server`, and `client`:

```bash
npm run build
```

Start the production server (which serves both the API/Socket.IO and the built frontend on port `3001`):

```bash
npm start
```

Then open **`http://localhost:3001`**.

---

## Controls

| Action | Keys |
| :--- | :--- |
| Move | `W A S D` or `Arrow Keys` |
| Place Bomb | `Spacebar` |
| Detonate Remote Bomb | `E` or `Shift` |
| Pause (Single Player) | `Escape` |

---

## Migrating from SQLite to PostgreSQL

Database operations are isolated behind the `IDatabase` interface in [`server/src/db/database.ts`](server/src/db/database.ts). To migrate to PostgreSQL in production:
1. Install `pg` and `@types/pg` in `server/`.
2. Implement `PostgresDatabase implements IDatabase` using the same standard SQL schema.
3. Swap `new SQLiteDatabase()` in `server/src/index.ts` based on `process.env.DATABASE_URL`.
