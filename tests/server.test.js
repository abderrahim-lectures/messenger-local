/**
 * Unit tests for src/server.js
 *
 * Run with: npm test
 * Uses Node.js built-in test runner (node --test) + supertest.
 */

const { test, describe, before, after } = require('node:test');
const assert  = require('node:assert/strict');
const request = require('supertest');

// Import the Express app (server must export `app` — see src/server.js)
const { app } = require('../src/server.js');

// ── HTML shell ──────────────────────────────────────────────────────────────

describe('HTML shell', () => {
  test('GET / returns 200 with HTML content-type', async () => {
    const response = await request(app).get('/');
    assert.equal(response.status, 200);
    assert.match(response.headers['content-type'], /text\/html/);
  });

  test('GET / includes the debug script tag', async () => {
    const response = await request(app).get('/');
    assert.ok(response.text.includes('/debug.js'), 'index.html must reference /debug.js');
  });

  test('GET / includes the webgl module script', async () => {
    const response = await request(app).get('/');
    assert.ok(response.text.includes('/assets/webgl.js'), 'index.html must reference /assets/webgl.js');
  });
});

// ── JavaScript bundles ──────────────────────────────────────────────────────

describe('JavaScript bundles', () => {
  test('GET /assets/webgl.js returns 200 with no-cache header', async () => {
    const response = await request(app).get('/assets/webgl.js');
    assert.equal(response.status, 200);
    assert.match(response.headers['content-type'], /javascript/);
    assert.match(response.headers['cache-control'] ?? '', /no-cache/);
  });

  test('GET /assets/App3D.js returns 200', async () => {
    const response = await request(app).get('/assets/App3D.js');
    assert.equal(response.status, 200);
    assert.match(response.headers['content-type'], /javascript/);
  });

  test('GET /debug.js returns 200', async () => {
    const response = await request(app).get('/debug.js');
    assert.equal(response.status, 200);
    assert.match(response.headers['content-type'], /javascript/);
  });
});

// ── Web workers ─────────────────────────────────────────────────────────────

describe('Web worker scripts', () => {
  const workerFiles = [
    'glyphworker.js',
    'dracoworker.js',
    'geometryworker.js',
    'msdfworker.js',
    'bitmapworker.js',
    'exrworker.js',
    'collisionworker.js',
    'charactergeoworker.js',
  ];

  for (const filename of workerFiles) {
    test(`GET /assets/${filename} returns 200`, async () => {
      const response = await request(app).get(`/assets/${filename}`);
      assert.equal(response.status, 200, `Worker ${filename} must be accessible`);
    });
  }
});

// ── Draco decoder ───────────────────────────────────────────────────────────

describe('Draco decoder (geometry decompression)', () => {
  test('GET /assets/libs/draco/draco_wasm_wrapper.js returns 200', async () => {
    const response = await request(app).get('/assets/libs/draco/draco_wasm_wrapper.js');
    assert.equal(response.status, 200);
  });

  test('GET /assets/libs/draco/draco_decoder.wasm returns 200 with wasm content-type', async () => {
    const response = await request(app).get('/assets/libs/draco/draco_decoder.wasm');
    assert.equal(response.status, 200);
    assert.equal(response.headers['content-type'], 'application/wasm',
      'WASM files must be served with application/wasm content-type');
  });
});

// ── Basis Universal KTX2 transcoder ─────────────────────────────────────────

describe('Basis Universal transcoder (texture decompression)', () => {
  test('GET /assets/libs/basis/basis_transcoder.js returns 200', async () => {
    const response = await request(app).get('/assets/libs/basis/basis_transcoder.js');
    assert.equal(response.status, 200);
  });

  test('GET /assets/libs/basis/basis_transcoder.wasm returns 200 with wasm content-type', async () => {
    const response = await request(app).get('/assets/libs/basis/basis_transcoder.wasm');
    assert.equal(response.status, 200);
    assert.equal(response.headers['content-type'], 'application/wasm');
  });
});

// ── Geometry assets ──────────────────────────────────────────────────────────

describe('Geometry assets (.drc files)', () => {
  const criticalDrcPaths = [
    'avatar/avatar-bones.drc',
    'avatar/avatar-idle.drc',
    'avatar/accessories/base.drc',
    'planets/present/full_0.drc',
    'planets/present/hitmesh_0.drc',
    'planets/present/grass.drc',
    'npcs/present/alien/alien.drc',
  ];

  for (const relativePath of criticalDrcPaths) {
    test(`GET /assets/geometries/${relativePath} returns 200 with octet-stream`, async () => {
      const response = await request(app).get(`/assets/geometries/${relativePath}`);
      assert.equal(response.status, 200, `${relativePath} must exist`);
      assert.equal(response.headers['content-type'], 'application/octet-stream');
    });
  }

  test('All 10 terrain LOD-0 chunks are present', async () => {
    for (let chunk = 0; chunk <= 9; chunk++) {
      const response = await request(app).get(`/assets/geometries/planets/present/full_${chunk}.drc`);
      assert.equal(response.status, 200, `Terrain chunk ${chunk} must exist`);
    }
  });

  test('All 5 collision hitmesh chunks are present', async () => {
    for (let chunk = 0; chunk <= 4; chunk++) {
      const response = await request(app).get(`/assets/geometries/planets/present/hitmesh_${chunk}.drc`);
      assert.equal(response.status, 200, `Hitmesh chunk ${chunk} must exist`);
    }
  });
});

// ── Texture assets ────────────────────────────────────────────────────────────

describe('Texture assets (.ktx2 files)', () => {
  const criticalTextures = [
    'clouds_noise_512.ktx2',
    'water-noises-highq.ktx2',
    'grass-blades-highq.ktx2',
    'eye-highq.ktx2',
    'mainchar-eye-highq.ktx2',
    'mouth-highq.ktx2',
    'lut.ktx2',
  ];

  for (const filename of criticalTextures) {
    test(`GET /assets/images/${filename} returns 200`, async () => {
      const response = await request(app).get(`/assets/images/${filename}`);
      assert.equal(response.status, 200, `Texture ${filename} must exist`);
    });
  }
});

// ── Font assets ───────────────────────────────────────────────────────────────

describe('Font assets (.font files)', () => {
  const fontFiles = [
    'UglyDave-Alternates-optimized.font',
    'heading.font',
    'planet.font',
  ];

  for (const filename of fontFiles) {
    test(`GET /assets/fonts/${filename} returns 200 with octet-stream`, async () => {
      const response = await request(app).get(`/assets/fonts/${filename}`);
      assert.equal(response.status, 200, `Font ${filename} must exist`);
      assert.equal(response.headers['content-type'], 'application/octet-stream');
    });
  }
});

// ── Audio assets ──────────────────────────────────────────────────────────────

describe('Audio assets (.ogg files)', () => {
  const criticalAudioFiles = [
    'audio/music/bgmusic-highq.ogg',
    'audio/ambiances/base.ogg',
    'audio/character/footsteps4.ogg',
    'audio/ui/click2.ogg',
  ];

  for (const relativePath of criticalAudioFiles) {
    test(`GET /assets/${relativePath} returns 200`, async () => {
      const response = await request(app).get(`/assets/${relativePath}`);
      assert.equal(response.status, 200, `Audio ${relativePath} must exist`);
    });
  }
});

// ── 404 handling ──────────────────────────────────────────────────────────────

describe('404 handling', () => {
  test('Missing asset returns 404 (not 200 with HTML redirect)', async () => {
    const response = await request(app).get('/assets/geometries/nonexistent.drc');
    assert.equal(response.status, 404, 'Missing assets must return 404, not a redirect to index.html');
  });

  test('Unknown page route falls back to index.html with 200', async () => {
    const response = await request(app).get('/some-unknown-page');
    assert.equal(response.status, 200);
    assert.match(response.headers['content-type'], /text\/html/);
  });
});

// ── Glyph library (dynamically imported by glyphworker) ──────────────────────

describe('Glyph library (dynamic import by glyphworker)', () => {
  test('GET /assets/libs/glyph/glyph.js returns 200 with JS content-type', async () => {
    const response = await request(app).get('/assets/libs/glyph/glyph.js');
    assert.equal(response.status, 200, 'glyph.js must be accessible — glyphworker dynamically imports it');
    assert.match(response.headers['content-type'], /javascript/);
  });

  test('GET /assets/libs/glyph/glyph.wasm returns 200 with wasm content-type', async () => {
    const response = await request(app).get('/assets/libs/glyph/glyph.wasm');
    assert.equal(response.status, 200, 'glyph.wasm must be accessible alongside glyph.js');
    assert.equal(response.headers['content-type'], 'application/wasm');
  });

  test('glyph.js file contains ES module default export', async () => {
    const response = await request(app).get('/assets/libs/glyph/glyph.js');
    assert.ok(
      response.text.includes('export default glyph'),
      'glyph.js must export a default — the dynamic import() in the bundle depends on c[0].default'
    );
  });
});

// ── dracoworker patch verification ───────────────────────────────────────────

describe('dracoworker.js UMD import patch', () => {
  test('dracoworker.js uses importScripts() not dynamic import()', async () => {
    const response = await request(app).get('/assets/dracoworker.js');
    assert.equal(response.status, 200);
    assert.ok(
      response.text.includes('importScripts'),
      'dracoworker.js must use importScripts() for UMD compat — see src/patch-dracoworker.js'
    );
    assert.ok(
      !response.text.includes('await import('),
      'dracoworker.js must NOT use dynamic import() on UMD draco_wasm_wrapper.js'
    );
  });

  test('dracoworker.js uses DracoDecoderModule global after importScripts()', async () => {
    const response = await request(app).get('/assets/dracoworker.js');
    assert.ok(
      response.text.includes('DracoDecoderModule({wasmBinary'),
      'dracoworker.js must call DracoDecoderModule() global (set by importScripts)'
    );
  });
});

// ── Emoji assets (icons + geometry) ──────────────────────────────────────────

describe('Emoji assets (emojiList requires 10 icons + 10 .drc files)', () => {
  test('All 10 emoji icon files present (0–9)', async () => {
    for (let i = 0; i <= 9; i++) {
      const response = await request(app).get(`/assets/images/ui/emojis/${i}.icon`);
      assert.equal(response.status, 200, `emojis/${i}.icon must exist`);
    }
  });

  test('All 10 emoji geometry files present (1–10)', async () => {
    for (let i = 1; i <= 10; i++) {
      const response = await request(app).get(`/assets/geometries/emojis/${i}.drc`);
      assert.equal(response.status, 200, `emojis/${i}.drc must exist`);
    }
  });
});

// ── Intro scene assets ────────────────────────────────────────────────────────

describe('Intro scene assets', () => {
  const introGeometry = ['button', 'clouds', 'galaxies', 'planet', 'title_vertical', 'trees', 'water'];

  for (const name of introGeometry) {
    test(`GET /assets/geometries/planets/present/intro/${name}.drc returns 200`, async () => {
      const response = await request(app).get(`/assets/geometries/planets/present/intro/${name}.drc`);
      assert.equal(response.status, 200, `intro/${name}.drc must exist`);
    });
  }
});

// ── Sidebutton icon files ─────────────────────────────────────────────────────

describe('Sidebutton UI icons (glyphworker dynamic load)', () => {
  const sidebuttonIcons = ['list', 'sound', 'sound-muted', 't-shirt', 'poo'];

  for (const name of sidebuttonIcons) {
    test(`GET /assets/images/ui/sidebuttons/${name}.icon returns 200`, async () => {
      const response = await request(app).get(`/assets/images/ui/sidebuttons/${name}.icon`);
      assert.equal(response.status, 200,
        `${name}.icon must exist — missing icons cause glyphworker to send id-less error messages`);
      assert.equal(response.headers['content-type'], 'application/octet-stream');
    });
  }
});

// ── glyphworker.js message-id patch ──────────────────────────────────────────

describe('glyphworker.js message-id patch', () => {
  test('glyphworker.js includes id in empty-buffer error response', async () => {
    const response = await request(app).get('/assets/glyphworker.js');
    assert.ok(
      response.text.includes('postMessage({id:t,error:'),
      'glyphworker must include id in error messages — see src/patch-glyphworker.js'
    );
    assert.ok(
      !response.text.includes('postMessage({error:"Buffer is empty."})'),
      'Bare error without id must be patched out'
    );
  });
});

// ── No COEP/COOP headers that break workers ───────────────────────────────────

describe('Security headers', () => {
  test('Response does NOT set Cross-Origin-Embedder-Policy (would break workers)', async () => {
    const response = await request(app).get('/');
    assert.equal(
      response.headers['cross-origin-embedder-policy'],
      undefined,
      'COEP must not be set — it blocks sub-resources without CORP headers'
    );
  });

  test('Asset responses include Cross-Origin-Resource-Policy header', async () => {
    const response = await request(app).get('/assets/webgl.js');
    assert.ok(
      response.headers['cross-origin-resource-policy'],
      'Assets should have CORP header for cross-origin Worker compatibility'
    );
  });
});
