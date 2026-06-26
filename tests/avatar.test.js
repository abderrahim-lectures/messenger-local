/**
 * Unit tests for src/avatar.js
 *
 * Tests avatar accessory validation, random generation, and file path resolution.
 * Run with: npm test
 */

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

const {
  ACCESSORIES,
  SLOT_ORDER,
  DEFAULT_AVATAR_FILES,
  getRandomAccessories,
  validateAccessories,
  accessoryNamesToFilePaths,
} = require('../src/avatar.js');

// ── ACCESSORIES catalogue ────────────────────────────────────────────────────

describe('ACCESSORIES catalogue', () => {
  test('contains exactly 5 slots', () => {
    assert.equal(Object.keys(ACCESSORIES).length, 5);
  });

  test('base slot has exactly 1 item', () => {
    assert.equal(ACCESSORIES.base.length, 1);
    assert.equal(ACCESSORIES.base[0], 'base');
  });

  test('hair slot has 7 items', () => {
    assert.equal(ACCESSORIES.hair.length, 7);
  });

  test('top slot has 9 items', () => {
    assert.equal(ACCESSORIES.top.length, 9);
  });

  test('bottom slot has 7 items', () => {
    assert.equal(ACCESSORIES.bottom.length, 7);
  });

  test('shoes slot has 7 items', () => {
    assert.equal(ACCESSORIES.shoes.length, 7);
  });

  test('slot names match SLOT_ORDER', () => {
    assert.deepEqual(SLOT_ORDER, ['base', 'hair', 'top', 'bottom', 'shoes']);
  });
});

// ── DEFAULT_AVATAR_FILES ──────────────────────────────────────────────────────

describe('DEFAULT_AVATAR_FILES', () => {
  test('bonesFile points to avatar/avatar-bones', () => {
    assert.equal(DEFAULT_AVATAR_FILES.bonesFile, 'avatar/avatar-bones');
  });

  test('modelFiles contains the base mesh', () => {
    assert.ok(DEFAULT_AVATAR_FILES.modelFiles.includes('avatar/accessories/base'));
  });

  test('animationFiles contains all 7 animations', () => {
    const expected = ['idle', 'run', 'sprint', 'air', 'afk1', 'afk2', 'afk3'];
    for (const anim of expected) {
      assert.ok(
        DEFAULT_AVATAR_FILES.animationFiles.some(f => f.endsWith(`avatar-${anim}`)),
        `animationFiles must contain avatar-${anim}`
      );
    }
  });
});

// ── getRandomAccessories ──────────────────────────────────────────────────────

describe('getRandomAccessories()', () => {
  test('returns an array with one entry per slot', () => {
    const choices = getRandomAccessories();
    assert.equal(choices.length, SLOT_ORDER.length);
  });

  test('every returned item is a valid accessory for its slot', () => {
    const choices = getRandomAccessories();
    choices.forEach((choice, index) => {
      const slotName = SLOT_ORDER[index];
      assert.ok(
        ACCESSORIES[slotName].includes(choice),
        `Choice "${choice}" at index ${index} must be in slot "${slotName}"`
      );
    });
  });

  test('generates different choices across calls (probabilistic)', () => {
    const results = new Set(
      Array.from({ length: 30 }, () => getRandomAccessories().join(','))
    );
    assert.ok(results.size > 1, 'Random choices should not all be identical');
  });

  test('first choice is always "base" (only one option in base slot)', () => {
    for (let i = 0; i < 10; i++) {
      const choices = getRandomAccessories();
      assert.equal(choices[0], 'base', 'base slot always resolves to "base"');
    }
  });
});

// ── validateAccessories ───────────────────────────────────────────────────────

describe('validateAccessories()', () => {
  test('valid full set passes through unchanged', () => {
    const valid = ['base', 'hair1', 'top1', 'bottom1', 'shoes1'];
    const result = validateAccessories(valid);
    assert.deepEqual(result, valid);
  });

  test('returns array of correct length for valid input', () => {
    const valid = ['base', 'hair3', 'top5', 'bottom2', 'shoes4'];
    assert.equal(validateAccessories(valid).length, SLOT_ORDER.length);
  });

  test('falls back to random when a choice is undefined', () => {
    const withGap = ['base', undefined, 'top1', 'bottom1', 'shoes1'];
    const result = validateAccessories(withGap);
    assert.equal(result.length, SLOT_ORDER.length);
    result.forEach((choice, i) => {
      assert.ok(ACCESSORIES[SLOT_ORDER[i]].includes(choice));
    });
  });

  test('falls back to random when a choice is from the wrong slot', () => {
    // hair1 is in the hair slot (index 1), not top slot (index 2)
    const swapped = ['base', 'hair1', 'hair2', 'bottom1', 'shoes1'];
    const result = validateAccessories(swapped);
    // With an invalid choice, the whole set gets randomised
    assert.equal(result.length, SLOT_ORDER.length);
  });

  test('handles empty array gracefully (returns random set)', () => {
    const result = validateAccessories([]);
    assert.equal(result.length, SLOT_ORDER.length);
  });
});

// ── accessoryNamesToFilePaths ─────────────────────────────────────────────────

describe('accessoryNamesToFilePaths()', () => {
  test('prefixes each name with avatar/accessories/', () => {
    const paths = accessoryNamesToFilePaths(['base', 'hair1', 'top3']);
    assert.deepEqual(paths, [
      'avatar/accessories/base',
      'avatar/accessories/hair1',
      'avatar/accessories/top3',
    ]);
  });

  test('handles empty input', () => {
    assert.deepEqual(accessoryNamesToFilePaths([]), []);
  });
});
