# Messenger — Local Offline Build

A 3D delivery game on a small planet. Original by Vicente Lucendo and Michael Sungaila (2025). Music by Kevin Colombin.

This is a fully self-contained, offline-capable local build. All assets, geometry, audio, and code are bundled locally. Multiplayer/WebSocket features have been removed.

## Quick Start

```bash
npm install
npm run dev
```

Then open **http://localhost:3000** in your browser.

## What was changed from the original

| Change | Detail |
|---|---|
| Worker URLs | Absolute `https://messenger.abeto.co/assets/*worker-*.js` → relative `/assets/*worker.js` |
| WebSocket | `MicroRealmConnection._createSocket()` replaced with a no-op (offline mode) |
| Reconnect logic | `_forceConnectionState()` replaced with no-op |
| Asset serving | All assets served locally under `public/assets/` |
| Entry point | `index.html` references local `webgl.js` + `App3D.js` instead of CDN |

## Tech Stack (original)

- **Three.js** r170+ — 3D rendering
- **postprocessing** v6.37.8 — post-FX (bloom, SSAO, depth of field, etc.)
- **Svelte 5** — UI components
- **Draco** — compressed 3D geometry (`.drc` files)
- **KTX2/Basis** — GPU-compressed textures (`.ktx2` files)
- Custom WebGL shaders — planet terrain, water, sky, grass, particle systems, MSDF text

## Asset Layout

```
public/
├── index.html
└── assets/
    ├── App3D.js              # Main game bundle (patched)
    ├── webgl.js              # Entry point (patched)
    ├── *worker.js            # 8 web workers (geometry, glyph, MSDF, bitmap, EXR, etc.)
    ├── libs/basis/           # KTX2 WASM transcoder
    ├── geometries/           # 209 Draco .drc files
    │   ├── avatar/           # Player skeleton + animations + accessories
    │   ├── npcs/present/     # 15 NPC characters with animations
    │   ├── planets/present/  # Planet terrain (10 chunks × 4 LODs), hitmesh, grass
    │   ├── birds/            # Bird flock geometry
    │   └── deliveries/       # Package/delivery item geometry
    ├── images/               # KTX2 textures (terrain, sky, water, particles, UI)
    ├── audio/                # 54 OGG audio files (music, SFX, ambiance, voice)
    └── fonts/                # MSDF font atlases
```

## Browser Requirements

- WebGL 2
- Chrome 120+ or Firefox 120+ recommended
- A GPU that supports KTX2/Basis compressed textures
