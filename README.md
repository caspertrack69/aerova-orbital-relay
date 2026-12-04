# AEROVA: Orbital Relay

**AEROVA: Orbital Relay** is a 3D spaceflight arcade game for the browser. Pilot a spacecraft from launch to lunar approach in a 75-second mission, collecting signal rings and dodging space debris along the way.

The game generates its spacecraft, planets, and visual effects procedurally and synthesizes sound in real time with the Web Audio API. A single HTML file bundles the game's code, styles, and icons. It runs without a backend, an account, or additional asset downloads.

## Run the game

The prebuilt game is included in the project. To serve it over HTTP, run the following command with Python 3 from the project directory. [Prebuilt HTML](index.html)

```bash
python -m http.server 5173 --bind 127.0.0.1 --directory dist
```

Open the preview and select **Begin mission**. [http://127.0.0.1:5173](http://127.0.0.1:5173)

The built-in `npm run dev` server returned HTTP 403 when tested on Windows.

## How to play

| Phase | Mission time | Objective |
| --- | --- | --- |
| Launch | Before 8 seconds | The spacecraft launches automatically. |
| Earth orbit | 8 seconds to just before 43 seconds | Steer the spacecraft, collect signal rings, and avoid debris. |
| Lunar approach | 43 to 75 seconds | Collect the remaining signals and complete the mission. |

The mission clock measures active flight time and excludes the initial countdown and any time spent paused.

| Control | Action |
| --- | --- |
| `W` `A` `S` `D` or arrow keys | Steer after the launch phase. |
| Hold `Space` or `Shift` | Apply thrust to improve steering response at the cost of more fuel. |
| `Esc` or `P` | Pause or resume the mission. |
| `M` | Toggle sound. |
| `C` | Switch between chase and wide camera views. |
| Touchscreen | Use the directional buttons to steer and hold `THRUST` to boost. |

Collect all **20 signal rings** for **100 points** each and finish the mission for a **500-point bonus**, up to **2,500 points** total. Each ring also replenishes fuel and reaction control system (RCS) reserves. Collisions deplete shields and fuel. The mission ends if either runs out. The game saves your best score and settings when local storage is available.

## Development

Use Node.js 20 or later and npm. The GitHub Pages workflow uses Node.js 22.

```bash
npm ci
npm test
npm run build
npm run check
```

`npm test` runs deterministic simulation tests. `npm run build` compiles Tailwind CSS, bundles JavaScript and Three.js with esbuild, and embeds Heroicons and license notices in the HTML. `npm run check` validates the structure and size of the build and confirms that both HTML files are identical.

After changing the source code, run `npm run build` again and reload the preview.

### Project structure

| Path | Purpose |
| --- | --- |
| `index.html`, `dist/index.html` | Identical game builds. The workflow deploys the copy in `dist/`. |
| `src/shell.html`, `src/ui.css` | HTML template, game interface, and component styles. |
| `src/main.js` | Input, interface, game lifecycle, and local storage. |
| `src/simulation.js` | Flight course, movement, collisions, and scoring rules. |
| `src/scene.js`, `src/software-scene.js` | Three.js/WebGL 2 renderer and Canvas fallback with 3D projection. |
| `src/audio.js` | Audio synthesis and volume controls. |
| `design-system.json`, `components.html` | Design token source and component catalog. |
| `tests/`, `tools/` | Simulation tests, build scripts, and artifact checks. |

Edit design tokens in `design-system.json`. The build automatically updates `src/tokens.css` and the `desigsystem.json` alias. If you change the course or scoring rules, update `courseVersion` in `src/simulation.js` so the new version tracks its own best score.

## Deployment

Serve the `dist/` directory from a static host. For GitHub Pages, select **GitHub Actions** as the deployment source under **Settings → Pages**. The workflow runs on pushes to `main` or when triggered manually. It publishes `dist/` after the tests, build, and artifact checks succeed. [GitHub Pages workflow](.github/workflows/pages.yml)

## Verification

- All 21 simulation tests passed. The automated pilot collected all 20 signal rings and scored 2,500 at simulation rates of 30, 60, and 120 Hz.
- Chrome testing covered two complete 75-second missions using the Canvas renderer over HTTP. The checks included steering, thrust, pausing, settings, and replay.
- Browser QA coverage is **partial**. WebGL 2 rendering, opening the game via `file://`, offline play, multitouch on physical devices, and audio output quality remain unverified. [QA report](qa-report.json)

To inspect mission status or frame intervals, run `AEROVA.status()` or `AEROVA.performance()` in the browser console.

## Documentation and license

- Design decisions and comparisons with the source references. [Reference analysis](reference-analysis.md)
- Design and gameplay changes during development. [Implementation notes](docs/implementation-notes.md) · [Iteration log](docs/iteration-log.md)
- **Mhd Abdul Rohman** developed the project with AI assistance under the MIT License. The build includes license notices for Three.js, Tailwind CSS, and Heroicons. [Project license](LICENSE) · [Dependency licenses](licenses/)
