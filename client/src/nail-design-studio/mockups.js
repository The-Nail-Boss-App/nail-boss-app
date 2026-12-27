// HM-05 to HM-08. Screen coordinates in a 561 × 701 portrait.
// [cuticle X, cuticle Y, degrees clockwise from right, projected length, width].
// Rows run thumb to pinky or big toe to little toe. A null slot is out of view.
export const tones = [
  [232, 184, 174],
  [224, 162, 136],
  [222, 146, 114],
  [164, 98, 77],
  [114, 68, 49],
  [79, 47, 40],
];
export const models = { adult: 'Adult', masculine: 'Masculine', mature: 'Mature', kids: 'Kids' };
export const poses = {
  check: 'The Nail Check',
  flat: 'Classic Salon Flat Lay',
  compact: 'Compact Mirror',
  perfume: 'Perfume Spray',
  clutch: 'Clutch Clasp',
  both: 'Both Feet',
  single: 'Single Foot',
  close: 'Toe Close-Up',
  combo: 'Matching Mani-Pedi',
};
// The first pose in each group is the approved default.
export const services = {
  Manicure: ['check', 'flat', 'compact', 'perfume', 'clutch'],
  Pedicure: ['both', 'single', 'close'],
  'Mani-Pedi': ['combo'],
};
export const initialMockup = { service: 'Manicure', pose: 'check', model: 'adult', tone: 3, side: 0 };
export const plates = {
  adult: {
    skin: [196, 119, 83],
    slots: [
      [139, 339, 27, 162, 67],
      [210, 159, 98, 148, 51],
      [279, 196, 107, 134, 56],
      [345, 247, 114, 137, 52],
      [401, 300, 124, 122, 41],
    ],
  },
  masculine: {
    skin: [188, 111, 78],
    slots: [
      [160, 327, 24, 131, 76],
      [214, 148, 99, 132, 62],
      [291, 204, 105, 111, 66],
      [356, 260, 110, 104, 60],
      [422, 301, 121, 102, 50],
    ],
  },
  mature: {
    skin: [190, 117, 82],
    slots: [
      [152, 322, 24, 128, 65],
      [220, 158, 98, 129, 53],
      [285, 208, 106, 107, 57],
      [342, 257, 111, 101, 53],
      [397, 301, 123, 100, 43],
    ],
  },
  kids: {
    skin: [208, 130, 92],
    slots: [
      [175, 315, 17, 53, 44],
      [239, 196, 97, 45, 41],
      [291, 232, 109, 46, 43],
      [341, 264, 115, 44, 40],
      [384, 299, 122, 37, 32],
    ],
  },
  compact: {
    skin: [188, 109, 69],
    slots: [
      [151, 342, 45, 182, 74],
      [272, 194, 111, 145, 61],
      [331, 248, 116, 147, 62],
      [387, 304, 122, 148, 60],
      [437, 356, 129, 135, 48],
    ],
  },
  perfume: { skin: [190, 110, 71], slots: [null, [329, 231, 122, 310, 119], null, null, null] },
  clutch: { skin: [184, 104, 65], slots: [[229, 302, 38, 326, 143], null, null, null, null] },
  flat: {
    skin: [163, 84, 51],
    slots: [
      [247, 286, 82, 95, 31],
      [208, 446, 82, 104, 33],
      [160, 476, 84, 108, 35],
      [102, 454, 83, 104, 34],
      [43, 392, 84, 93, 27],
      [306, 286, 98, 95, 31],
      [345, 449, 97, 104, 33],
      [397, 477, 95, 108, 35],
      [453, 457, 96, 104, 34],
      [512, 392, 95, 93, 27],
    ],
  },
  close: { skin: [171, 92, 54], slots: [[295, 146, 94, 371, 324], null, null, null, null] },
  single: {
    skin: [185, 107, 64],
    slots: [
      [99, 403, 106, 97, 90],
      [186, 470, 107, 52, 51],
      [261, 478, 105, 47, 47],
      [332, 475, 105, 43, 43],
      [401, 449, 114, 34, 35],
    ],
  },
  both: {
    skin: [186, 107, 64],
    slots: [
      [235, 521, 95, 56, 56],
      [170, 552, 94, 30, 31],
      [126, 539, 92, 26, 28],
      [89, 517, 86, 24, 23],
      [55, 481, 78, 23, 19],
      [332, 521, 84, 56, 56],
      [397, 550, 85, 30, 31],
      [440, 536, 85, 27, 28],
      [476, 515, 86, 25, 24],
      [510, 480, 95, 23, 19],
    ],
  },
  combo: {
    skin: [182, 102, 64],
    slots: [
      [113, 496, 103, 92, 83],
      [199, 560, 105, 50, 48],
      [270, 565, 105, 46, 45],
      [338, 562, 108, 41, 41],
      [405, 536, 113, 34, 34],
      null,
      [355, 176, 57, 117, 40],
      [327, 239, 54, 124, 45],
      [265, 256, 49, 123, 42],
      [171, 238, 46, 105, 34],
    ],
  },
};

export function photoKey({ pose, model }) {
  return pose === 'check' ? model : pose;
}

export function placements(options, nails) {
  const key = photoKey(options);
  const pair = key === 'flat' || key === 'both';
  return plates[key].slots.flatMap((slot, i) => {
    if (!slot) return [];
    // Looking down at the client, their right side is on the viewer's left.
    const index = (i % 5) + (pair ? (i < 5 ? 5 : 0) : options.side * 5);
    const [x, y, angle, maxLength, width] = slot;
    const short =
      key === 'kids' || ['single', 'both', 'close'].includes(key) || (key === 'combo' && i < 5);
    const length = Math.min(3, Math.max(0.5, nails[index].length));
    const minLength = Math.min(maxLength, width * 1.28);
    const height = short ? maxLength : minLength + ((maxLength - minLength) * (length - 0.5)) / 2.5;
    return [{ index, x, y, angle: angle - 90, width, height, short }];
  });
}
