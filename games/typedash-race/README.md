# Dynamic Dash - Neon Typing Race

A synthwave / outrun typing-race game where you race AI opponents in a **Street Race** (night city) or **Boat Race** (neon harbor).

## How to run

No install, no build step, and no server needed. Unzip the folder and open **`index.html`** directly in any modern browser (Chrome, Edge, Firefox, Safari). All fonts (`Orbitron` and `JetBrains Mono`) and assets are bundled locally for 100% offline play.

## Screens & Controls

1. **Title Screen**: Animated neon logo, perspective grid & striped sunset sun, **Start**, **Stats**, **Effects: Full / Lite** toggle, and **Sound: Off / On** toggle.
2. **Mode Select**: Choose **Street Race** or **Boat Race** with live animated mini-previews.
3. **Difficulty Select**: Choose **Easy**, **Medium**, **Hard**, or **Super hard** (with rival pace meter & target WPM).
4. **Race**: Type the highlighted word and press **Space** (or **Enter**) to **boost**. Mistyping causes a **jerk** and drops you back to constant cruising speed.
5. **Results & Stats**: View race standings, WPM, accuracy, combo, money, points, and recent history.

**Keyboard navigation:** Use **Arrow keys** + **Enter** to choose on selection screens, and **Esc** to go back.

## Difficulty

| Level      | Text                                         | Rivals                         |
|------------|----------------------------------------------|--------------------------------|
| Easy       | short sentences, lowercase letters only      | relaxed (about 13 WPM to win)  |
| Medium     | longer sentences, lowercase letters only     | about 23 WPM to win            |
| Hard       | capitals + lowercase + punctuation           | about 35 WPM to win            |
| Super hard | capitals + punctuation + **numbers**         | about 47 WPM to win            |

## Theme Variables (`css/theme.css`)

You can customize the neon palette in `css/theme.css` under `:root`:

- `--bg-void` (`#07000f`), `--bg-deep` (`#12002b`), `--bg-panel` (`#1d0640`)
- `--neon-magenta` (`#ff2bd6`), `--neon-pink` (`#ff2d95`), `--neon-cyan` (`#00f0ff`), `--neon-purple` (`#b026ff`), `--neon-orange` (`#ff8a00`), `--neon-yellow` (`#ffe600`)
- `--ok` (`#39ff14`), `--err` (`#ff3860`)
- `--text` (`#f4eaff`), `--muted` (`#9b86c9`)

## Accessibility & Performance

- **Effects: Full / Lite**: Lite mode disables scanlines, glitch effects, and reduces particle counts.
- **`prefers-reduced-motion`**: Automatically disables animations and reduces motion when enabled in OS settings.
- **Storage Migration**: Existing `typedash2.*` browser stats and difficulty are automatically migrated to `dynamicdash.*` keys.

## Files

```
index.html        page layout & screens
favicon.svg       neon retro vector favicon
css/theme.css     neon palette, local @font-face rules, CRT/grid & button styles
css/style.css     screen layouts, typing terminal, HUD, results & stats
fonts/            bundled OFL woff2 fonts (Orbitron & JetBrains Mono)
js/config.js      tunable numbers: speeds, boost strength, jerk time, difficulty
js/texts.js       sentence pools for each difficulty
js/race.js        race physics: constant speed, boosts, jerk, AI rivals (no DOM)
js/audio.js       WebAudio synth sound effects (muted by default)
js/fx.js          particles, shockwaves, afterimages, glitch & pre-rendered glow cache
js/render.js      canvas renderer: outrun street & neon harbor scenes + HUD
js/screens.js     inline SVG logo, title/mode/diff screens & mini-previews
js/main.js        game flow, keyboard nav, typing input, results, stats & migration
```
