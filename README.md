# Birth Chart Field Guide

**Live site: https://chelseatroy.github.io/birth-chart-field-guide/**

Enter a birth date, time, and place and get a plain-English, interactive field guide to that birth chart. It's written for someone who knows nothing about astrology.

The guide includes:

- the big three (Sun, Moon, and Rising)
- a clickable chart wheel
- seven short lessons: planets, signs, houses, aspects, advanced patterns, current transits, and a phrasebook

## How it works

Everything runs in the browser. There is no server and nothing gets stored.

| File | What it does |
|---|---|
| `docs/js/ephemeris.js` | Planet positions ([Astronomy Engine](https://github.com/cosinekitty/astronomy), vendored, MIT), true lunar node, mean Black Moon Lilith, Ascendant/Midheaven, Vertex/Anti-Vertex, Placidus houses (Whole Sign fallback near the poles), aspects. |
| `docs/js/content.js` | The words: every planet-in-sign reading, houses, aspect types, dignities, glossary. |
| `docs/js/analysis.js` | Turns a chart into findings: headline, chart ruler, moon phase, sect, dignity, stelliums, grand trines, T-squares, transits, Saturn/Jupiter returns, phrasebook. |
| `docs/js/render.js` | Draws the wheel and the lessons. |
| `docs/js/app.js` | Entry form, place search, and shareable links. |

**Privacy.** The only network call is the place search. It sends the typed town name to [Open-Meteo's geocoding API](https://open-meteo.com/en/docs/geocoding-api) and gets back coordinates and a time zone. Birth details live only in the URL fragment (`#...`), which browsers never send to a server. Anyone with a chart's link can see those details.

**Accuracy.** Planet positions agree with the Swiss Ephemeris to within about 0.02°. Historical time zones come from the browser's built-in time zone database.

## Develop

```sh
npm run serve   # http://localhost:8000
npm test        # math + analysis checks (Node 20+)
```

GitHub Pages serves the `docs/` folder from `main`.
