// All coordinates are relative to the centre of the nail area, in a
// 960-unit-wide document. A pose always refers to the same Studio finger.
export const arrangements = [
  'Classic stacked', 'Straight across', 'Staggered', 'Fan display',
  'Diagonal cascade', 'Mirrored hands', 'Luxury press-on display', 'Signature nail spotlight',
];
export const dimensions = { Landscape: 600, Square: 960, Portrait: 1200 };
export const templateKey = 'anitaset.presentation.templates.v1';
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const radians = angle => angle * Math.PI / 180;
const pose = (x, y, size, angle = 0) => ({ x, y, size, angle });

function slot(layout, i) {
  const c = i % 5, j = c - 2, t = i - 4.5, side = i < 5 ? -1 : 1;
  switch (layout) {
    case 1: return pose(t * 89, 0, 140);
    case 2: return pose(t * 87, i % 2 ? 88 : -88, 191);
    case 3: {
      const a = t * 8.7;
      return pose(619 * Math.sin(radians(a)), 619 * Math.cos(radians(a)) - 544, 133, -a);
    }
    case 4: return pose(j * 144 + side * 47, j * 29 + side * 89, 143, -11);
    case 5: return pose(side * (68 + c * 84), [85,-8,-72,-31,51][c],
      [129,138,142,138,123][c], side * [21,11,2,-8,-16][c]);
    case 6: return pose(j * 130, side * 89, 148);
    case 7: {
      if (i === 3) return pose(-253, 0, 340);
      const col = i >= 5 ? j : (c === 4 ? 1.5 : c - 1.5);
      return pose(167 + col * 102, side * 95, 148);
    }
    default: return pose(j * 143, side * 106, 184);
  }
}

export function arrange(layout = 0, signature = 3) {
  const poses = Array.from({ length: 10 }, (_, i) => slot(layout, i));
  if (layout === 7) [poses[3], poses[signature]] = [poses[signature], poses[3]];
  return { layout, signature, poses, spacing: 100 };
}

export function singlePose() {
  return { layout: 0, signature: 0, spacing: 100, poses: [pose(0, 0, 340)] };
}

export function initialPresentation(single = false) {
  return { ...(single ? singlePose() : arrange()), transparent: false, format: 'Landscape', background: '#fff8f4', shadow: 24,
    showTitle: true, showArtist: false, titleSize: 100, artistSize: 100, logoSize: 100 };
}

// Percentages keep the same proportions on the preview and the PNG.
function percentage(value, minimum, maximum) {
  return Number.isFinite(value) ? clamp(value, minimum, maximum) : 100;
}
function typography(state, titleText, artistText) {
  const title = state.showTitle && titleText.trim() ? 40 * percentage(state.titleSize, 70, 150) / 100 : 0;
  const artist = state.showArtist && artistText.trim() ? 28 * percentage(state.artistSize, 70, 160) / 100 : 0;
  return { title, artist };
}

export function middle(state, titleText = '', artistText = '') {
  const { title, artist } = typography(state, titleText, artistText);
  const shift = state.format === 'Landscape' ? Math.max(0, title + artist - 58) : 0;
  return dimensions[state.format] / 2 + 5 + shift;
}

// Allow room for the caption, logo and shadow even at a rotated corner.
// This uses the whole transparent source tile, including raised artwork.
export function fitPose(p, format) {
  const a = radians(p.angle);
  const cos = Math.abs(Math.cos(a)), sin = Math.abs(Math.sin(a));
  const size = clamp(p.size, 55, 370);
  const dx = 461 - size * (cos / 4 + sin / 2);
  const dy = dimensions[format] / 2 - 87 - size * (cos / 2 + sin / 4);
  return pose(clamp(p.x, -dx, dx), clamp(p.y, -dy, dy), size, p.angle);
}

// Store positions at 100% spacing. Applying the spread only at draw time
// lets a wide layout return to its original spacing after reaching an edge.
export function positions(state) {
  return state.poses.map(p => fitPose({
    ...p, x: p.x * state.spacing / 100, y: p.y * state.spacing / 100,
  }, state.format));
}

export function changePose(state, index, change) {
  const poses = state.poses.slice();
  const p = fitPose({ ...positions(state)[index], ...change }, state.format);
  poses[index] = { ...p, x: p.x * 100 / state.spacing, y: p.y * 100 / state.spacing };
  return { ...state, poses };
}

export function hitTest(state, x, y) {
  let nearest = -1, distance = Infinity;
  positions(state).forEach((p, i) => {
    const a = radians(p.angle), dx = x - p.x, dy = y - p.y;
    const u = dx * Math.cos(a) + dy * Math.sin(a);
    const v = dy * Math.cos(a) - dx * Math.sin(a);
    const score = Math.hypot(u * 2, v) / p.size;
    if (Math.abs(u) <= p.size / 4 + 5 && Math.abs(v) <= p.size / 2 + 5 && score <= distance) {
      nearest = i;
      distance = score;
    }
  });
  return nearest;
}

// Explicit allowlist for local storage. Never store pixels, a Studio design,
// client information, artist names or booking links with a reusable layout.
export function templateSettings(value, single = false) {
  if (!value || !Number.isInteger(value.layout) || !arrangements[value.layout] ||
      !Number.isInteger(value.signature) || value.signature < 0 || value.signature > 9 ||
      !Object.keys(dimensions).includes(value.format) || !/^#[0-9a-f]{6}$/i.test(value.background) ||
      !Number.isFinite(value.shadow) || !Number.isFinite(value.spacing) ||
      !Array.isArray(value.poses) || value.poses.length !== (single ? 1 : 10) ||
      !value.poses.every(p => p && [p.x, p.y, p.size, p.angle].every(Number.isFinite))) return null;
  if (single && (value.signature !== 0 || value.layout !== 0)) return null;
  return { layout: value.layout, signature: value.signature, format: value.format,
    transparent: value.transparent === true,
    background: value.background, shadow: clamp(value.shadow, 0, 80),
    spacing: clamp(value.spacing, 65, 140), showTitle: Boolean(value.showTitle),
    showArtist: Boolean(value.showArtist),
    titleSize: percentage(value.titleSize, 70, 150),
    artistSize: percentage(value.artistSize, 70, 160),
    logoSize: percentage(value.logoSize, 80, 150),
    poses: value.poses.map(p => pose(clamp(p.x, -800, 800), clamp(p.y, -900, 900),
      clamp(p.size, 55, 370), clamp(p.angle, -180, 180))) };
}

export function layoutKey(single) {
  return single ? templateKey + '.single' : templateKey;
}

export function readTemplates(storage, single = false) {
  const entries = JSON.parse(storage.getItem(layoutKey(single)) ?? '[]');
  if (!Array.isArray(entries)) throw new Error('Invalid layout library');
  return entries.map(item => {
    const settings = templateSettings(item?.settings, single);
    if (!settings || typeof item.name !== 'string') throw new Error('Invalid layout');
    return { name: item.name, settings };
  });
}

// Web Locks serialize callbacks, but another renderer can still see the
// previous localStorage snapshot. Keep a receipt in the lock manager until
// the requests queued behind this write have run. Only IDs change on add
// and delete. No saved settings or extra storage keys are needed.
const layoutIds = entries => JSON.stringify(entries.map(entry => entry.id));

async function visibleRevision(locks, key) {
  const prefix = key + ':revision:';
  let revision = 0;
  let ids;
  for (const { name } of (await locks.query()).held) {
    if (!name.startsWith(prefix)) continue;
    const [number, expected] = JSON.parse(name.slice(prefix.length));
    if (number > revision) {
      revision = number;
      ids = expected;
    }
  }
  if (ids !== undefined) {
    const visible = () => layoutIds(JSON.parse(window.localStorage.getItem(key))) === ids;
    if (!visible()) {
      await new Promise((resolve, reject) => {
        const finish = error => {
          clearTimeout(timer);
          window.removeEventListener('storage', check);
          if (error) reject(error);
          else resolve();
        };
        const check = () => {
          try {
            if (visible()) finish();
          } catch (error) { finish(error); }
        };
        const timer = setTimeout(() => finish(new Error('Layout update unavailable')), 3000);
        window.addEventListener('storage', check);
        check();
      });
    }
  }
  return entries => new Promise((resolve, reject) => {
    const receipt = prefix + JSON.stringify([revision + 1, layoutIds(entries)]);
    locks.request(receipt, () => {
      // Queue cleanup on the original lock, never await it inside that lock.
      const drained = locks.request(key, () => {});
      resolve();
      return drained;
    }).catch(reject);
  });
}

// V1 tabs replace their entire array. Leave that key intact for rollback and
// import once, before showing records that can become delete targets.
export function withPresetLibrary(single, operation) {
  const locks = navigator.locks;
  const key = 'anitaset.presentation.templates.v2' + (single ? '.single' : '');
  const run = async () => {
    const publish = locks && await visibleRevision(locks, key);
    const storage = window.localStorage;
    const raw = storage.getItem(key);
    const entries = raw === null
      ? readTemplates(storage, single).map((item, index) => ({ ...item, id: locks ? crypto.randomUUID() : String(index) }))
      : JSON.parse(raw);
    if (!Array.isArray(entries) || entries.some(item => !item || typeof item.id !== 'string' ||
      !item.id || typeof item.name !== 'string' || !templateSettings(item.settings, single)) ||
      new Set(entries.map(item => item.id)).size !== entries.length) throw new Error('Invalid layout library');
    let written;
    const write = next => {
      if (!locks) throw new Error('Preset writes require browser locks');
      storage.setItem(key, JSON.stringify(next));
      written = next;
    };
    if (raw === null && locks) write(entries);
    const result = operation(entries, write);
    if (written) await publish(written);
    return result;
  };
  return locks ? locks.request(key, run) : Promise.resolve().then(run);
}

function contrast(hex) {
  const rgb = hex.match(/[0-9a-f]{2}/gi).map(v => parseInt(v, 16) / 255)
    .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722 > .21 ? '#271020' : '#ffffff';
}

// Drawing selection is opt-in for the editor. Thumbnails and exports never
// draw selection handles, guides, bounding boxes or preset labels.
export function drawPresentation(canvas, image, logo, state, options = {}) {
  const { width = 2400, selected = -1, title = '', artist = '', thumbnail = false } = options;
  const h = dimensions[state.format], scale = width / 960;
  canvas.width = width;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.imageSmoothingQuality = 'high';
  const box = (x, y, w, height, fill, radius) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, height, radius);
    ctx.fill();
  };
  if (!state.transparent) {
    ctx.fillStyle = state.background;
    ctx.fillRect(0, 0, 960, h);
  }
  ctx.save();
  const centerY = middle(state, title, artist);
  ctx.translate(480, centerY);
  if (state.layout === 6) {
    box(-371,-208,742,416,'#321225',24);
    box(-361,-198,722,396,'#dfb878',18);
    box(-358,-195,716,390,'#321225',16);
    box(-338,-177,676,354,'#f7e8e2',10);
    box(-318,-1,636,2,'#d8b5a4',0);
  }
  if (state.layout === 7) {
    box(-400,-206,294,412,'#dcb69d',147);
    box(-396,-202,286,404,state.background,143);
  }
  // Above any presentation frame, behind the nail art, anchored to the page.
  if (!thumbnail && !state.transparent) {
    const w = 2.4 * percentage(state.logoSize, 80, 150);
    const stampHeight = w * .36;
    const bottom = h - centerY - 14;
    box(-w / 2 - 10, bottom - stampHeight - 6, w + 20, stampHeight + 12, '#321225', 14);
    ctx.drawImage(logo, 0, logo.height * .32, logo.width, logo.height * .36,
      -w / 2, bottom - stampHeight, w, stampHeight);
  }
  positions(state).forEach(({ x, y, size, angle }, i) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(radians(angle));
    if (state.shadow && !thumbnail) {
      ctx.shadowColor = 'rgba(42, 8, 30, ' + state.shadow / 100 + ')';
      ctx.shadowOffsetX = 2 * scale;
      ctx.shadowOffsetY = 5 * scale;
      ctx.shadowBlur = 8 * scale;
    }
    ctx.drawImage(image, i % 5 * 480, Math.floor(i / 5) * 960, 480, 960,
      -size / 4, -size / 2, size / 2, size);
    ctx.restore();
  });
  if (selected >= 0) {
    const { x, y, angle, size } = positions(state)[selected];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(radians(angle));
    ctx.setLineDash([9,5]);
    ctx.strokeStyle = '#dc167e';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-size / 4 - 4, -size / 2 - 4, size / 2 + 8, size + 8);
    ctx.restore();
  }
  ctx.restore();
  if (thumbnail) return;
  ctx.fillStyle = state.transparent ? '#271020' : contrast(state.background);
  ctx.textAlign = 'center';
  const sizes = typography(state, title, artist);
  if (sizes.title) {
    ctx.font = 'bold ' + sizes.title + 'px Georgia, serif';
    ctx.fillText(title, 480, 10 + sizes.title, 876);
  }
  if (sizes.artist) {
    ctx.font = '600 ' + sizes.artist + 'px Arial, sans-serif';
    const top = sizes.title ? 10 + sizes.title * 1.2 : 12;
    ctx.fillText(artist, 480, top + sizes.artist, 876);
  }
}
