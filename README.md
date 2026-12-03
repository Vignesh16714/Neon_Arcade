# NEON ARCADE 🕹️

A retro-futuristic **game hub** built with pure **HTML, CSS, and JavaScript**.
No build step, no frameworks, no dependencies — just two Google Fonts and a shared neon design system.

---

## 📁 Project Structure

```
game hub/
├── index.html                  # The hub — arcade cabinet landing page
├── shared/
│   └── shared.css              # Shared neon design system (tokens, CRT fx, screens, buttons)
├── games/
│   ├── pingy-pong/
│   │   └── index.html          # PINGY PONG — classic pong with power-ups & cosmetics
│   ├── type-strike/
│   │   └── index.html          # TYPE STRIKE — typing defense game
│   └── roller/                 # BULLET HEAVEN — survival / boss rush
│       ├── index.html
│       ├── css/style.css
│       └── js/                 # modular engine (config, core, entities, ui, utils)
│   └── typedash-race/          # DYNAMIC DASH — neon typing race
│       ├── index.html
│       ├── css/
│       ├── fonts/
│       └── js/                 # race engine, renderer, audio, fx, screens
└── png pong/                   # Legacy standalone copy of Pingy Pong (kept for reference)
```

---

## 🎮 Games

### PINGY PONG
Classic neon pong with power-ups, combos & charged shots.

- **Modes:** 1 Player (vs AI, 3 difficulties) · 2 Players (local, same keyboard)
- **Power-ups:** Shrink opponent, Speed ball, Multiball
- **Cosmetics:** Win 1P matches to unlock paddle colors and ball trails (persisted via `localStorage`)
- **Controls:**
  - Desktop: drag with the mouse on the board, or use `↑` `↓` / `W` `S`
  - Mobile: drag/touch directly on the board (split-screen touch in 2P)
  - Hold `SPACE` (or the on-screen HOLD CHARGE button) to charge a power shot
  - `ESC` / `P` to pause

### TYPE STRIKE
Destroy descending drones by typing words before they breach your shield.

- **Endless waves:** word difficulty (easy → expert) and spawn rate scale with survival time
- **Scoring:** word-length based, speed bonuses, streak multipliers (x1.5 → x3)
- **Stats:** score, words destroyed, accuracy, peak WPM, highest streak, time survived + high score (persisted via `localStorage`)
- **Controls:** just your keyboard — type the word shown on a drone to lock on and destroy it

### BULLET HEAVEN
A bullet-heaven survival / boss-rush game (in active development).

- **Controls:** `WASD` / arrows to move · `SPACE` to dash · mouse to aim · `ESC` / `P` to pause
- **Engine:** modular JS (`js/config`, `js/core`, `js/entities`, `js/ui`, `js/utils`)

### DYNAMIC DASH
A synthwave / outrun typing-race game where you race AI opponents in a **Street Race** or **Boat Race**.

- **Modes & Difficulty:** Street Race & Boat Race across Easy, Medium, Hard, and Super hard
- **Controls:** Type the highlighted word and press `SPACE` / `ENTER` to boost; `Arrow` keys + `ENTER` to navigate menus

---

## 🚀 Run Locally

Simply open `index.html` in any modern browser — no server or setup required.

Or serve the folder (recommended for a clean URL):

```bash
# any static server works, e.g.
python -m http.server 8000
# then visit http://localhost:8000
```

---

## ✨ Design Notes

- All games share the same design tokens via [`shared/shared.css`](shared/shared.css): void-black background, cyan/magenta neon accents, CRT scanlines, vignette, glitch titles, screen-transition state machine.
- Sound effects are tiny **WebAudio** oscillator beeps — no audio files, mutable from the in-game HUD.
- Every game is a single self-contained `index.html` and links back to the hub, so the whole arcade works from `file://` as well as any static host.