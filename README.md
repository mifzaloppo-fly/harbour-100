# Harbour 100

A realistic car simulator that runs in the browser: **100 cars** on the **real streets of Monaco**, with races, traffic, weather and online multiplayer.

**Play or download:** https://harbour-100.web.app/

![Harbour 100](docs/preview.jpg)

## What is in it
- 59 km of real streets with their real names, tunnels, bridges and hills
- 100 invented cars in 10 classes, each with its own shape, engine, grip and gears
- Free drive with traffic, three races against seven rivals, and rooms for up to 12 players
- Neon sunset, sunrise, midday and night; clear, rain, after rain and sea mist
- Wet-road reflections, bloom, haze, Gerstner-wave sea, tyre smoke, motion blur and slow motion
- Four-wheel physics: suspension on each wheel, weight transfer, tyre slip and wheelspin, engine and gears, downforce
- Mouse, keyboard, PS4/PS5 controller and touch

## Controls
| | Keyboard | PS4/PS5 |
|---|---|---|
| Accelerate / brake | W / S | R2 / L2 |
| Steer | A D | Left stick |
| Handbrake | Space | Cross or R1 |
| Slow motion | F | L1 |
| Camera / reset | C / R | Triangle / Circle |
| Horn / lights | H / L | Square / D-pad up |
| Look around / look back | hold B | Right stick / R3 |
| Pause | Esc | Options |

**Mouse:** hold left to accelerate, right to brake, move left or right to steer, press the wheel for the handbrake, roll it to change camera.

## Build
```
npm install
npm run build   # writes docs/index.html, one self-contained file
```
`tools/prep.py` rebuilds the world file from the map and height data (needs numpy, scipy, matplotlib).

## Credits
Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL](https://opendatacommons.org/licenses/odbl/). The map extract is from 2012, so newer buildings are missing. `src/world.bin.gz` is a derived database under the same licence. Heights: NASA SRTM. Building heights and some hillside houses are estimated. Libraries: three.js, PeerJS (MIT). Rider hand shape: WebXR generic hand from @webxr-input-profiles/assets (MIT), reshaped into a glove by `tools/hand.py`. Fonts: Barlow (OFL).

All cars and makers are fictional. Not connected with any race or motorsport body.

`tools/prep.py` expects `data/monaco.osm.gz` and `data/N43E007.hgt`; both ship with the [GraphHopper](https://github.com/graphhopper/graphhopper/tree/master/core/files) sample files.

## Inside the car

Press C until the view is Inside, or press M to open the car's screen. It has a map, music, lights and weather. The music in `docs/play/music` is original, written in code by `tools/music.py`. The song Kamin plays through the artists' own YouTube video and is not part of this project. Songs a player adds stay on that player's device.

Accounts use Firebase. `setup.sh` switches them on once, and `firestore.rules` lets each player read and change only their own save.

## Beyond Monaco

The Riviera Highway runs 42 km from Nice through Monaco to Menton, Ventimiglia and Sanremo. The hills and coastline are real (NASA height data). The highway route is worked out by `tools/outer.py`, and the streets of those four towns are invented. The land is built a piece at a time as you drive (`src/outer.js`).


Vehicle bodies are adapted from free CC BY 4.0 and CC0 models: see [docs/play/models/CREDITS.md](docs/play/models/CREDITS.md). They are converted by `tools/models.py`.

## Ground, trees and grass
Made from CC0 (public domain) pictures: Poly Haven (Aerial Grass Rock, Gravel Ground 01, Rock Face 03, Fir Tree 01) and ambientCG (leaf and bark sets). Prepared by `tools/nature.py`; files in `docs/play/nat/`.
