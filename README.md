<p align="center">
  <a href="https://cadence.chinmayjha.tech/">
    <img src="./assets/icons/readme-banner.svg" alt="Cadence — Minimal Stopwatch, Countdown Timer & Pomodoro" width="100%" />
  </a>
</p>

<p align="center">
  <strong>A fast, zero-dependency timing instrument for study, workouts, and deep work.</strong><br/>
  No accounts. No ads. No visual noise. Runs completely offline.
</p>

<p align="center">
  <a href="https://cadence.chinmayjha.tech/"><strong>Live App</strong></a> ·
  <a href="https://cadence.chinmayjha.tech/#stopwatch">Stopwatch</a> ·
  <a href="https://cadence.chinmayjha.tech/#timer">Countdown Timer</a> ·
  <a href="https://cadence.chinmayjha.tech/#pomodoro">Pomodoro</a>
</p>

---

## Why Cadence?

Most web timers fall into two extremes: dated utilities cluttered with ads, or bloated productivity dashboards locked behind logins and paywalls. **Cadence** is built around Swiss chronograph clarity—matte surfaces, tabular monospace digits that never jitter, hairline borders, and instant keyboard control—running smoothly at 60 FPS even on low-end mobile devices.

---

## Features

### Three Independent Modes

Run a Pomodoro session in the background while taking quick stopwatch splits—each mode maintains its own drift-free wall-clock anchor (`Date.now()`) and persists safely across page reloads.

- **Stopwatch**
  - Centisecond precision (`00:00.00`) with a 1-click **Calm Mode** (`00:00`) for distraction-free study.
  - Live current-lap split counter directly beneath the dial.
  - Lap analytics with automatic **Fastest** and **Slowest** highlights, `±` delta vs. average, inline custom lap notes, real-time search filter, one-click copy, and CSV export.
  - **5-second Undo Reset** toast to protect against accidental resets.
- **Countdown Timer**
  - Quick presets (`1m`, `5m`, `10m`, `15m`, `25m`, `45m`) plus inline click-to-edit `HH:MM:SS` custom durations.
  - One-tap `+1m` extension while running, optional focus label (`"Focusing on..."`), synthesized 3-note completion chime, and background browser notifications.
- **Pomodoro**
  - Structured **Focus · Short Break · Long Break** cycles with a 4-dot progress indicator.
  - Fully customizable intervals, optional auto-advance between phases, and daily completed Pomodoro tracking.

### Power-User & Hardware Integrations

- **Hybrid Dual-View Clock:** Switch between the sweeping 60-tick **Chronograph Dial** and oversized **Minimal Digits** for across-the-room visibility.
- **Document Picture-in-Picture:** Pop out an always-on-top mini floating timer window on supported desktop browsers (`Chrome` / `Edge`).
- **Screen Wake Lock:** Automatically prevents your phone or laptop from sleeping while a timer is running.
- **Local Session History:** Automatically logs completed timers, Pomodoros, and stopwatch runs over 5 seconds with daily totals and CSV export.
- **4 Offline-First Themes:** **Obsidian** (matte dark), **Paper** (WCAG AAA light), **OLED Pitch** (true black), and **Atmosphere** (ambient gradient or custom uploaded wallpaper, auto-compressed via `<canvas>` to protect storage quota).
- **Offline-First PWA:** Installable on mobile and desktop with home-screen shortcuts straight to Stopwatch, Timer, or Pomodoro.
- **Zero External JS Dependencies:** Pure HTML, CSS, and vanilla JavaScript—inline SVGs and Web Audio API sound synthesis (no audio files or icon CDNs).

---

## Keyboard Shortcuts

| Key         | Action                                                             |
| :---------- | :----------------------------------------------------------------- |
| `Space`     | Start / Pause active mode                                          |
| `L`         | Record Lap (Stopwatch) · Add `+1m` (Timer) · Skip Phase (Pomodoro) |
| `R`         | Reset active mode                                                  |
| `1` `2` `3` | Switch to Stopwatch / Timer / Pomodoro                             |
| `V`         | Toggle Chronograph Dial / Minimal Digits view                      |
| `F`         | Toggle Fullscreen focus mode                                       |
| `P`         | Open / close Picture-in-Picture mini window                        |
| `H`         | Open Session History drawer                                        |
| `,`         | Open Settings drawer                                               |
| `?`         | View Keyboard Shortcuts                                            |
| `Esc`       | Close active drawer or modal                                       |

---

## Project Structure

```text
.
├── index.html                   # Semantic app shell, inline SVGs, SEO & JSON-LD
├── 404.html                     # Theme-synced custom error page
├── sw.js                        # Root-scoped offline-first Service Worker
├── robots.txt                   # Search engine crawler directives
├── sitemap.xml                  # Canonical XML sitemap
├── config/
│   └── manifest.json            # PWA metadata & mode shortcuts
└── assets/
    ├── css/
    │   └── styles.css           # Design tokens, 4 themes, responsive layout
    ├── js/
    │   └── script.js            # Timing engine, Web Audio, Wake Lock, PiP, History
    └── icons/
        ├── favicon.svg          # Vector brand mark
        ├── favicon.png          # 512x512 PWA / Apple touch icon
        ├── og-image.svg         # Source 1200x630 social preview card
        ├── og-image.png         # Exported Open Graph image
        └── readme-banner.svg    # GitHub repository hero banner
```

---

## Running Locally

No build tools, bundlers, or package managers required. Serve the root folder with any static server so Service Worker and PWA features work properly:

```bash
# Clone the repository
git clone [https://github.com/chinmayjha/Aesthetic-Stopwatch.git](https://github.com/chinmayjha/Aesthetic-Stopwatch.git)
cd Aesthetic-Stopwatch

# Option 1: Python
python3 -m http.server 8080

# Option 2: Node.js
npx serve .
```

Then open `http://localhost:8080` in your browser.

---

## License

Released under the [MIT License](./LICENSE).

Built by [Chinmay Jha](https://chinmayjha.tech).
