# Become a Big Fish (めざせ オオモノ, become-big-fish)

A 3D swimming game for ages 4 to 8: become a carp, a tuna, or a shark, eat and grow, and finally turn into something legendary.

*[日本語の README](README.md)*

▶ [Play](https://ankardo.com/play/become-big-fish/) (phone in portrait or PC; free, with no ads or sign-up; in Japanese)

<img src="https://ankardo.com/screenshots/become-big-fish/02.png" width="280" alt="Become a Big Fish">

## How to play

- Press and drag to swim in that direction; arrow keys work on a PC too
- Collect food to open the gate, and swim through it to the next scene
- Hide from dangerous fish in water plants or a school of small fish
- If you run out of hearts, you restart from the same scene

## Development

Written in TypeScript with Three.js. You need Node.js 22 (22.22.2 or later) or 24.15 or later.

```bash
npm ci
npm run dev     # development server
npm test        # tests
npm run lint    # lint
npm run build   # type check and build
```

| Path | Contents |
|---|---|
| `src/rules/` | Game rules, independent of the 3D drawing |
| `src/stages/` | Tables that describe each stage |
| `src/models/`・`src/places/` | Fish shapes and scenery |
| `src/view/`・`src/ui/` | Drawing the scenes, and buttons |
| `tools/` | Measuring difficulty, taking screenshots, and exporting music |

GitHub Actions publishes a preview when changes are merged to `develop`, and the live version when they are merged to `main`.

## Documentation (in Japanese)

- [Development guide](docs/development.md): detailed rules, and how to build and check the game
- [`docs/balance.md`](docs/balance.md): results of the difficulty measurements
- [`CLAUDE.md`](CLAUDE.md): the rules Claude follows

## License and credits

- Three.js (MIT License): [`public/three-LICENSE.txt`](public/three-LICENSE.txt)
- Some instrument sounds: [`public/LICENSE-YMF825.txt`](public/LICENSE-YMF825.txt)
