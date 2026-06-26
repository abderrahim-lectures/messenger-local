/**
 * Avatar configuration and validation.
 *
 * This module defines the character customisation catalogue and the rules for
 * validating / resolving a set of accessory choices.  It is extracted from the
 * game bundle so it can be unit-tested independently of Three.js.
 */

'use strict';

// ── Catalogue ─────────────────────────────────────────────────────────────────

/** All available accessory slots and the items available for each slot. */
const ACCESSORIES = {
  base:   ['base'],
  hair:   ['hair1', 'hair2', 'hair3', 'hair4', 'hair5', 'hair6', 'hair7'],
  top:    ['top1',  'top2',  'top3',  'top4',  'top5',  'top6',  'top7',  'top8', 'top9'],
  bottom: ['bottom1', 'bottom2', 'bottom3', 'bottom4', 'bottom5', 'bottom6', 'bottom7'],
  shoes:  ['shoes1', 'shoes2', 'shoes3', 'shoes4', 'shoes5', 'shoes6', 'shoes7'],
};

/** Ordered list of slot names (order matters for array-index serialisation). */
const SLOT_ORDER = Object.keys(ACCESSORIES);

// ── Default file paths ────────────────────────────────────────────────────────

/** Geometry and animation files shared by every avatar. */
const DEFAULT_AVATAR_FILES = {
  bonesFile:      'avatar/avatar-bones',
  modelFiles:     ['avatar/accessories/base'],
  animationFiles: [
    'avatar/avatar-idle',
    'avatar/avatar-run',
    'avatar/avatar-sprint',
    'avatar/avatar-air',
    'avatar/avatar-afk1',
    'avatar/avatar-afk2',
    'avatar/avatar-afk3',
  ],
};

// ── Pure functions ────────────────────────────────────────────────────────────

/**
 * Returns one random item from each accessory slot.
 * @returns {string[]} One accessory name per slot, in SLOT_ORDER order.
 */
function getRandomAccessories() {
  return SLOT_ORDER.map(slot => {
    const options = ACCESSORIES[slot];
    const randomIndex = Math.floor(Math.random() * options.length);
    return options[randomIndex];
  });
}

/**
 * Validates that `choices` contains exactly one valid item for each slot.
 * Invalid entries are replaced with random valid choices.
 *
 * @param {string[]} choices - One accessory name per slot (in SLOT_ORDER order).
 * @returns {string[]}        Sanitised choices, always with one entry per slot.
 */
function validateAccessories(choices) {
  const slotFilled = new Array(SLOT_ORDER.length).fill(false);

  for (let choiceIndex = 0; choiceIndex < choices.length; choiceIndex++) {
    const choiceName = choices[choiceIndex];
    if (!choiceName) continue;

    for (let slotIndex = 0; slotIndex < SLOT_ORDER.length; slotIndex++) {
      const slotName       = SLOT_ORDER[slotIndex];
      const slotOptions    = ACCESSORIES[slotName];
      const choiceIsInSlot = slotOptions.includes(choiceName) && choiceIndex === slotIndex;

      if (choiceIsInSlot) {
        slotFilled[slotIndex] = true;
        break;
      }
    }
  }

  const hasAnyInvalidSlot = slotFilled.some(filled => !filled);
  return hasAnyInvalidSlot ? getRandomAccessories() : choices;
}

/**
 * Converts validated accessory names into geometry file paths.
 * @param {string[]} validatedChoices - Already-validated accessory names.
 * @returns {string[]} Relative paths (without extension) for each accessory mesh.
 */
function accessoryNamesToFilePaths(validatedChoices) {
  return validatedChoices.map(name => `avatar/accessories/${name}`);
}

module.exports = {
  ACCESSORIES,
  SLOT_ORDER,
  DEFAULT_AVATAR_FILES,
  getRandomAccessories,
  validateAccessories,
  accessoryNamesToFilePaths,
};
