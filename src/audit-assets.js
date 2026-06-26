/**
 * Scans App3D.js for all asset paths referenced (static + known dynamic patterns)
 * and reports which ones are missing from the local public/ directory.
 *
 * Run with: node src/audit-assets.js
 */

'use strict';

const fs   = require('fs');
const path = require('path');

const BUNDLE    = path.join(__dirname, '..', 'public', 'assets', 'App3D.js');
const ASSETS    = path.join(__dirname, '..', 'public', 'assets');
const GEO_DIR   = path.join(ASSETS, 'geometries');
const IMG_DIR   = path.join(ASSETS, 'images');
const AUDIO_DIR = path.join(ASSETS, 'audio');

const source = fs.readFileSync(BUNDLE, 'utf8');

function exists(filePath) {
  return fs.existsSync(filePath);
}

const missing = [];

function checkGeo(relPath) {
  const full = path.join(GEO_DIR, relPath);
  if (!exists(full)) missing.push({ type: 'geometry', path: relPath, url: `/assets/geometries/${relPath}` });
}

function checkImg(relPath) {
  const full = path.join(IMG_DIR, relPath);
  if (!exists(full)) missing.push({ type: 'image', path: relPath, url: `/assets/images/${relPath}` });
}

function checkAudio(relPath) {
  const full = path.join(AUDIO_DIR, relPath);
  if (!exists(full)) missing.push({ type: 'audio', path: relPath, url: `/assets/audio/${relPath}` });
}

// ── Static .drc paths ─────────────────────────────────────────────────────────

const staticDrc = [...source.matchAll(/"([a-zA-Z0-9_/.-]+\.drc)"/g)]
  .map(m => m[1]);
for (const p of new Set(staticDrc)) checkGeo(p);

// ── Dynamic .drc paths (known patterns) ───────────────────────────────────────

// terrain: full_N, lod 1-3, low variants
for (let n = 0; n <= 9; n++) {
  checkGeo(`planets/present/full_${n}.drc`);
  for (let lod = 1; lod <= 3; lod++) checkGeo(`planets/present/full-lod-${lod}_${n}.drc`);
  for (const prefix of ['', 'low/']) {
    checkGeo(`planets/present/${prefix}full_${n}.drc`);
    for (let lod = 1; lod <= 3; lod++) checkGeo(`planets/present/${prefix}full-lod-${lod}_${n}.drc`);
  }
}

// tree-leaves (5 chunks × regular + low)
for (let i = 0; i <= 4; i++) {
  checkGeo(`planets/present/tree-leaves_${i}.drc`);
  checkGeo(`planets/present/low/tree-leaves_${i}.drc`);
}

// hitmesh (5 chunks)
for (let i = 0; i <= 4; i++) checkGeo(`planets/present/hitmesh_${i}.drc`);

// emojis (1-10)
for (let i = 1; i <= 10; i++) checkGeo(`emojis/${i}.drc`);

// ── Icon files ────────────────────────────────────────────────────────────────

const staticIcons = [...source.matchAll(/"(ui\/[^"]+\.icon)"/g)].map(m => m[1]);
for (const p of new Set(staticIcons)) checkImg(p);

// sidebuttons (dynamic)
for (const name of ['list', 'sound', 'sound-muted', 't-shirt', 'poo']) {
  checkImg(`ui/sidebuttons/${name}.icon`);
}

// emojis (0-9, dynamic)
for (let i = 0; i <= 9; i++) checkImg(`ui/emojis/${i}.icon`);

// ── Audio files ───────────────────────────────────────────────────────────────

const staticOgg = [...source.matchAll(/"([a-zA-Z0-9_/.-]+\.ogg)"/g)].map(m => m[1]);
for (const p of new Set(staticOgg)) checkAudio(p);

// ── Report ────────────────────────────────────────────────────────────────────

if (missing.length === 0) {
  console.log('✓ All known assets are present locally.');
} else {
  console.log(`✗ ${missing.length} missing asset(s):\n`);
  for (const { type, url } of missing) {
    console.log(`  [${type.padEnd(8)}] ${url}`);
  }
}
