# AEROVA: Orbital Relay

**AEROVA: Orbital Relay** is a 3D spaceflight arcade game for the browser. Pilot a spacecraft from launch to lunar approach in a 75-second mission, collecting signal rings and dodging space debris along the way.

The game generates its spacecraft, planets, and visual effects procedurally and synthesizes sound in real time with the Web Audio API. A single HTML file bundles the game's code, styles, and icons. It runs without a backend, an account, or additional asset downloads.

## Run the game

The prebuilt game is included in the project. To serve it over HTTP, run the following command with Python 3 from the project directory. [Prebuilt HTML](index.html)

```bash
python -m http.server 5173 --bind 127.0.0.1 --directory dist
```

Open the preview and select **Begin mission**. [http://127.0.0.1:5173](http://127.0.0.1:5173)

For development, install the dependencies and run `npm run dev` to preview the project locally.

## How to play

| Phase          | Mission time                        | Objective                                                     |
| -------------- | ----------------------------------- | ------------------------------------------------------------- |
| Launch         | Before 8 seconds                    | The spacecraft launches automatically.                        |
| Earth orbit    | 8 seconds to just before 43 seconds | Steer the spacecraft, collect signal rings, and avoid debris. |
| Lunar approach | 43 to 75 seconds                    | Collect the remaining signals and complete the mission.       |

The mission clock measures active flight time and excludes the initial countdown and any time spent paused.

| Control                       | Action                                                              |
| ----------------------------- | ------------------------------------------------------------------- |
| `W` `A` `S` `D` or arrow keys | Steer after the launch phase.                                       |
| Hold `Space` or `Shift`       | Apply thrust to improve steering response at the cost of more fuel. |
| `Esc` or `P`                  | Pause or resume the mission.                                        |
| `M`                           | Toggle sound.                                                       |
| `C`                           | Switch between chase and wide camera views.                         |
| Touchscreen                   | Use the directional buttons to steer and hold `THRUST` to boost.    |

Collect all **20 signal rings** for **100 points** each and finish the mission for a **500-point bonus**, up to **2,500 points** total. Each ring also replenishes fuel and reaction control system (RCS) reserves. Collisions deplete shields and fuel. The mission ends if either runs out. The game saves your best score and settings when local storage is available.

## Development

Use Node.js 22.13 or later within the 22.x series, or Node.js 24 or later. CI uses Node.js 22.

```bash
npm ci
npm run verify
```

`npm run verify` runs ESLint, Prettier, the Node test suite, the production build, and the artifact checks. The build compiles Tailwind CSS, bundles JavaScript and Three.js with esbuild, and embeds Heroicons and dependency license notices. The artifact checks parse the finished HTML and confirm that both copies are byte-identical.

After changing the source code, run `npm run build` again and reload the preview.

### Project structure

| Path                                                      | Purpose                                                                  |
| --------------------------------------------------------- | ------------------------------------------------------------------------ |
| `index.html`, `dist/index.html`                           | Identical game builds. The workflow deploys the copy in `dist/`.         |
| `src/shell.html`, `src/styles/`                           | HTML template and game styles.                                           |
| `src/main.js`, `src/app/`                                 | Application bootstrap, lifecycle, and mission session.                   |
| `src/game/`                                               | Deterministic course, movement, collisions, and scoring rules.           |
| `src/rendering/`                                          | Three.js/WebGL 2 renderer and Canvas fallback with 3D projection.        |
| `src/audio/`, `src/input/`, `src/persistence/`, `src/ui/` | Audio, controls, preferences, and DOM presentation.                      |
| `design-system.json`, `components.html`                   | Design token source and component catalog.                               |
| `tests/`, `tools/`                                        | Regression tests, preview server, build, artifact checks, and packaging. |

Edit design tokens in `design-system.json`. The build automatically updates `src/tokens.css` and the `desigsystem.json` alias. If you change the course or scoring rules, update `courseVersion` in `src/game/config.js` so the new version tracks its own best score.

## Deployment

Serve the `dist/` directory from a static host. For GitHub Pages, select **GitHub Actions** as the deployment source under **Settings → Pages**. The workflow publishes `dist/` after verification on pushes to `master` or manual runs from that branch. [GitHub Pages workflow](.github/workflows/pages.yml)

## Verification

- The automated pilot collected all 20 signal rings and scored 2,500 at simulation rates of 30, 60, and 120 Hz. The release QA report records the full test suite and results. [QA report](qa-report.json)
- Chrome testing covered two complete 75-second missions using the Canvas renderer over HTTP. The checks included steering, thrust, pausing, settings, and replay.
- Browser QA coverage is **partial**. WebGL 2 rendering, opening the game via `file://`, offline play, multitouch on physical devices, and audio output quality remain unverified. [QA report](qa-report.json)

To inspect mission status or frame intervals, run `AEROVA.status()` or `AEROVA.performance()` in the browser console.

## Documentation and license

- Design decisions and comparisons with the source references. [Reference analysis](reference-analysis.md)
- Design and gameplay changes during development. [Implementation notes](docs/implementation-notes.md) · [Iteration log](docs/iteration-log.md)
- Runtime boundaries, contribution workflow, and release history. [Architecture](docs/architecture.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)
- **Mhd Abdul Rohman** developed the project with AI assistance under the MIT License. The build includes license notices for Three.js, Tailwind CSS, and Heroicons. [Project license](LICENSE) · [Dependency licenses](licenses/)
