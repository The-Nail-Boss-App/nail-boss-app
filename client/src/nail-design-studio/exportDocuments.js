import QRCode from 'qrcode-terminal/vendor/QRCode';
import correction from 'qrcode-terminal/vendor/QRCode/QRErrorCorrectLevel';

export function checkedLink(input = '') {
  if (!input.trim()) return '';
  try {
    const url = new URL(input.trim());
    if (url.protocol === 'https:' && !url.username && !url.password && url.href.length <= 300) return url.href;
  } catch { /* Keep invalid drafts editable. */ }
  return null;
}

const percent = number => Math.round(number * 100) + '%';
const clean = value => String(value ?? '').replace(/[\t\r\n]+/g, ' ').trim();
const words = value => typeof value === 'string' && value.replace(/[-_]/g, ' ');
const join = items => items.filter(Boolean).join(' · ');

// Read final stack entries only. Never serialize the document, edit history,
// uploaded files or private notes into client-facing metadata.
export function layerRecipe(layer) {
  const { payload: p, transform: t } = layer;
  const s = p.settings || {};
  const tip = p.kind === 'french-tip' ? p.data : null;
  const location = layer.type === 'sticker'
    ? `center ${percent(t.x)} across, ${percent(t.y)} down · size ${percent(t.scaleX)}`
    : null;
  const colors = [...new Set([p.color, p.tint, p.gel?.color, tip?.colorHex, s.colorB, s.colorC, s.colorD,
    s.colorE, s.secondaryColor, s.centerColor, s.auraColor, s.tint, ...Object.values(p.gemColors || {})].filter(Boolean))];
  return join([layer.name, tip && join([tip.style, tip.tipType, tip.tipHeight != null && 'height ' + percent(tip.tipHeight)]),
    p.target === 'french-tip' && 'on tip', words(s.foil), words(s.finish), s.texture, s.style,
    s.foil && s.scale != null && `scale ${s.scale}%`, colors.join(' / '), location,
    t?.rotation && `${Math.round(t.rotation)}°`, layer.opacity < 1 && 'opacity ' + percent(layer.opacity)]);
}

const themes = {
  pearl: ['#fff8f4', '#301327', '#9c2058', '#f4e1e6'],
  ice: ['#f3f8ff', '#152643', '#24508c', '#dfeaf9'],
  lilac: ['#fbf6ff', '#321641', '#7929a0', '#f1e2fc'],
};

function qr(ctx, link, x, y, size) {
  const code = new QRCode(0, correction.M);
  code.addData(link);
  code.make();
  const count = code.getModuleCount();
  const scale = ctx.getTransform().a;
  const unit = Math.floor(size * scale / (count + 8));
  const pad = Math.floor((size * scale - count * unit) / 2);
  ctx.save();
  ctx.resetTransform();
  ctx.fillStyle = '#fff';
  ctx.fillRect(x * scale, y * scale, size * scale, size * scale);
  ctx.fillStyle = '#170f1c';
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (code.isDark(row, col)) ctx.fillRect(x * scale + pad + col * unit, y * scale + pad + row * unit, unit, unit);
    }
  }
  ctx.restore();
}

// Page commands keep preview, PNG and PDF on the same coordinates. Only
// the page being viewed or written is rasterized, including long notes.
function sheet(width, height, scale, theme, defaults = themes.pearl) {
  const [paper, ink, accent, tint] = themes[theme] || defaults;
  const commands = [];
  const measure = document.createElement('canvas').getContext('2d');
  const font = (size, weight, serif) => `${weight} ${size}px ${serif ? 'Georgia, serif' : 'Arial, sans-serif'}`;
  const box = (x, y, w, h, fill, radius = 0) => commands.push(ctx => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  });
  box(0, 0, width, height, paper);
  function text(value, x, y, size, color = ink, max = width, center = false, weight = 400, serif = false) {
    const str = clean(value);
    if (!str) return;
    commands.push((ctx, vector) => {
      ctx.fillStyle = color;
      ctx.font = font(size, weight, serif);
      ctx.textAlign = center ? 'center' : 'left';
      const actual = Math.min(max, ctx.measureText(str).width);
      if (vector && !serif && /^[\x20-\x7e·°–—’•€‘“”]+$/.test(str)) {
        vector.push({ str, x: center ? x - actual / 2 : x, y, size, color, actual, weight });
      } else ctx.fillText(str, x, y, max);
    });
  }
  function wrap(input, size, max) {
    measure.font = font(size, 400, false);
    const lines = [];
    for (const block of String(input).split(/\r?\n/)) {
      let line = '';
      for (const word of block.split(/\s+/)) {
        if (measure.measureText(line + ' ' + word).width > max && line) {
          lines.push(line);
          line = '';
        }
        if (line) line += ' ';
        for (const char of word) {
          if (measure.measureText(line + char).width > max) {
            lines.push(line);
            line = '';
          }
          line += char;
        }
      }
      if (line.trim()) lines.push(line);
    }
    return lines;
  }
  const logo = (image, x, y, w) => commands.push(ctx => {
    ctx.drawImage(image, 0, image.height * .32, image.width, image.height * .36, x - w / 2, y, w, w * .36);
  });
  function hands(image, x, y, w, h) {
    const step = (w - 42) / 5;
    const cell = h / 2;
    const r = Math.min((step - 8) / 480, (cell - 27) / 960);
    ['LEFT', 'RIGHT'].forEach((label, row) => {
      text(label, x, y + cell * (row + .5), 8, accent, 38, false, 700);
      for (let col = 0; col < 5; col++) {
        const cx = x + 42 + step * (col + .5);
        commands.push(ctx => ctx.drawImage(image, col * 480, row * 960, 480, 960,
          cx - r * 240, y + row * cell + (cell - 18 - r * 960) / 2, r * 480, r * 960));
        text(['Thumb','Index','Middle','Ring','Pinky'][col], cx, y + (row + 1) * cell - 6, 9, ink, step, true);
      }
    });
  }
  const link = (href, x, y, size, area) => {
    if (!href) return;
    commands.push(ctx => qr(ctx, href, x, y, size));
    page.annotation = { href, area };
  };
  function tile(image, index, center, top, height) {
    commands.push(ctx => ctx.drawImage(image, index % 5 * 480, Math.floor(index / 5) * 960,
      480, 960, center - height / 4, top, height / 2, height));
  }
  const page = { tile, draw: fn => commands.push(fn), width, height, paper, ink, accent, tint, box, text, wrap, logo, hands, link,
    render(canvas, vector, resolution = scale) {
      canvas.width = width * resolution;
      canvas.height = height * resolution;
      const ctx = canvas.getContext('2d');
      ctx.scale(resolution, resolution);
      commands.forEach(draw => draw(ctx, vector));
    },
  };
  return page;
}

export const cardLayouts = ['The Atelier', 'The Remix', 'The Gold Standard', 'After Dark',
  'The Escape', 'The Artisan', 'The Glam Edit', 'The Studio Standard'];
export const printLayouts = ['The Professional', 'The Assembly Guide', 'The Creative Playbook'];

// Artwork stays on its own light panel. Each arrangement reserves a full
// 480 x 960 source tile per finger, including any overhanging embellishments.
const cardColors = [
  ['#fff7f6','#461629','#9b3157','#f7dfe4'],
  ['#fffdf5','#11101a','#ac0058','#ffde23'],
  ['#fff9eb','#171411','#835515','#e6c47e'],
  ['#fff9f8','#190e14','#ad122c','#f2c6cf'],
  ['#f7ffff','#003947','#006971','#bdeee7'],
  ['#fffdf6','#0a2868','#a33811','#ffdb87'],
  ['#fffbfd','#22091c','#ba0063','#ffc3e5'],
  ['#ffffff','#17181b','#3c414a','#e7e7ea'],
];

export function clientCard(art, logo, fields) {
  const { title, artist, theme, price, duration, message, booking, layout = 0, texture } = fields;
  const page = sheet(540, 675, 2, theme, cardColors[layout]);
  const { text, box, ink, paper, accent, tint } = page;
  if (texture) page.draw(ctx => {
    const w = texture.width / 4, h = texture.height / 2;
    ctx.drawImage(texture, layout % 4 * w + 4, Math.floor(layout / 4) * h + 4,
      w - 8, h - 8, 0, 0, 540, 675);
  });
  const brand = artist || 'Custom nail design';
  const panel = (x, y, w, h, color, radius = 0) => {
    box(x - 2, y - 2, w + 4, h + 4, tint, radius + 2);
    box(x, y, w, h, color, radius);
  };
  function heading(x, y, w, serif, left = false, reverse = false) {
    const cx = left ? x + 16 : x + w / 2;
    text(brand.toUpperCase(), cx, y + 22, 12, reverse ? paper : accent, w - 32, !left, 700);
    text(title, cx, y + 62, serif ? 36 : 31, reverse ? paper : ink, w - 32, !left, 700, serif);
  }
  function showcase(x, y, w, h) {
    if (!fields.details) {
      page.hands(art, x, y, w, h);
      return;
    }
    const { shapes, lengths, finishes, colors, occasion, appointment, contact } = fields.details;
    const rail = 134, start = x + w - rail;
    const rows = [
      ['Shape', shapes], ['Length', lengths], ['Finish', finishes],
      ['Occasion', occasion], ['Appointment', appointment], ['Contact', contact],
    ].filter(([, value]) => value?.trim());
    page.hands(art, x - 3, y, w - rail - 4, h - 28);
    box(start, y + 3, rail, h - 6, tint, 6);
    box(start + 2, y + 5, rail - 4, h - 10, paper, 5);
    box(start, y + 3, rail, 26, ink, 5);
    text('DESIGN DETAILS', start + rail / 2, y + 20, 10, paper, 120, true, 700);
    const stride = Math.min(53, (h - 38) / rows.length);
    rows.forEach(([label, value], i) => {
      const top = y + 33 + i * stride;
      text(label, start + 9, top + 12, 10, accent, 116, false, 700);
      text(value, start + 9, top + 26, 11, ink, 116);
    });
    if (colors.length) {
      box(x, y + h - 25, w - rail - 9, 1, tint);
      text('Base colors', x, y + h - 8, 10, accent, 70, false, 700);
      colors.forEach((color, i) => {
        box(x + 74 + i*19, y + h - 20, 16, 16, tint, 8);
        box(x + 75 + i*19, y + h - 19, 14, 14, color, 7);
      });
    }
  }
  function details(x, y, w, left = false) {
    const cx = left ? x + 14 : x + w / 2;
    const info = join([price, duration]);
    text(info, cx, y + (message ? 22 : 35), 18, accent, w - 28, !left, 700);
    const copy = clean(message);
    let size = 14;
    while (size > 8 && page.wrap(copy, size, w - 28).length > 2) size--;
    const lines = page.wrap(copy, size, w - 28);
    lines.forEach((line, i) => text(line, cx, y + (info ? 46 : 33) - (lines.length - 1)*6 + i*15,
      size, ink, w - 28, !left));
  }
  function action(y, side = 'right') {
    const left = side === 'left';
    const cx = booking ? (left ? 321 : 219) : 270;
    box(34, y, 472, 94, ink, 6);
    text(booking ? 'Book this set' : 'Message me to book', cx, y + 40, 25, paper, 336, true, 700, true);
    text(booking ? 'Scan here or tap to book in the PDF' : 'Include the design name in your message',
      cx, y + 64, 12, paper, 336, true);
    page.link(booking, left ? 41 : 411, y + 3, 88, [34, y, 472, 94]);
  }
  switch (layout) {
    case 0:
      panel(30, 48, 480, 579, paper, 60);
      heading(30, 57, 480, true);
      box(195, 139, 150, 1, accent);
      showcase(50, 146, 440, 282);
      details(42, 435, 456);
      action(504);
      break;
    case 1:
      panel(24, 31, 417, 80, ink);
      heading(24, 30, 417, false, true, true);
      panel(39, 128, 474, 298, paper);
      showcase(52, 132, 445, 287);
      panel(24, 437, 438, 65, paper);
      details(24, 440, 438, true);
      action(519, 'left');
      break;
    case 2:
      panel(52, 46, 436, 81, ink);
      heading(52, 45, 436, true, false, true);
      panel(30, 146, 480, 362, paper);
      showcase(47, 151, 446, 280);
      box(48, 435, 444, 2, tint);
      details(36, 441, 468);
      action(520);
      break;
    case 3:
      panel(30, 36, 480, 426, paper, 9);
      showcase(46, 44, 448, 320);
      box(30, 372, 480, 90, ink);
      heading(33, 375, 474, true, true, true);
      panel(65, 468, 410, 63, paper, 4);
      details(65, 469, 410);
      action(538, 'left');
      break;
    case 4:
      panel(67, 53, 406, 96, paper, 42);
      heading(77, 60, 386, true);
      panel(31, 168, 478, 338, paper, 18);
      showcase(48, 172, 444, 265);
      details(39, 441, 462);
      action(521);
      break;
    case 5:
      panel(33, 29, 474, 150, paper, 8);
      heading(33, 33, 474, false);
      box(53, 112, 434, 1, accent);
      details(40, 115, 460);
      panel(33, 198, 474, 298, paper, 8);
      showcase(48, 204, 444, 285);
      action(518, 'left');
      break;
    case 6:
      panel(58, 26, 454, 87, ink, 17);
      heading(58, 29, 454, true, false, true);
      panel(25, 133, 457, 301, paper, 24);
      showcase(40, 138, 428, 289);
      panel(72, 450, 440, 65, paper, 25);
      details(72, 452, 440);
      action(531);
      break;
    default:
      panel(36, 37, 468, 484, paper);
      heading(36, 44, 468, false, true);
      box(52, 125, 436, 3, ink);
      showcase(53, 137, 434, 306);
      box(52, 446, 436, 1, accent);
      details(36, 452, 468, true);
      action(527);
  }
  box(207, 632, 126, 42, ink, 9);
  page.logo(logo, 270, 634, 108);
  return [page];
}

export function blueprint(art, logo, nails, fields) {
  const { layout = 0, title, artist, theme, reference, notes, materials, steps, fingers, sizes } = fields;
  const pages = [];
  let p, y;
  function start() {
    p = sheet(612, 792, 3, theme, [
      ['#fffdf9','#28212d','#653d63','#f3ebef'], themes.ice,
      ['#fff8fd','#391730','#9c2058','#f7deed'],
    ][layout]);
    pages.push(p);
    p.box(0, 0, 612, 56, p.ink);
    p.logo(logo, 306, 4, 131);
    p.text('NAIL BLUEPRINT   /   PRINT PROOF', 306, 77, 12, p.accent, 520, true, 700);
    p.text(title, 34, 110, layout === 2 ? 31 : 25, p.ink, 375, false, 700, layout !== 1);
    p.text(artist, 420, 108, 11, p.ink, 154);
    y = 126;
  }
  function section(title, rows) {
    if (!rows.length) return;
    let index = 0;
    while (index < rows.length) {
      if (y + 49 > 745) start();
      p.box(34, y, 544, 21, layout === 2 ? p.ink : p.tint, layout === 1 ? 6 : 0);
      if (layout === 1) p.box(34, y, 4, 21, p.accent);
      p.text(title + (index ? '  (continued)' : ''), 44, y + 15, 11, layout === 2 ? p.paper : p.accent, 520, false, 700);
      y += 35;
      while (index < rows.length && y <= 741) {
        p.text(rows[index++], 44, y, 10.5, p.ink, 522);
        y += 15;
      }
      y += 1;
    }
  }
  start();
  if (layout === 1) {
    p.text('Assembly order', 34, y + 14, 14, p.ink, 260, false, 700);
    p.text('Left hand first   /   Right hand second', 328, y + 14, 11, p.accent, 248);
    nails.forEach((nail, i) => {
      const x = 34 + i % 5 * 110, top = y + 25 + Math.floor(i / 5) * 151;
      p.box(x, top, 104, 145, p.tint, 6);
      p.text(String(i + 1).padStart(2, '0'), x + 7, top + 16, 11, p.accent, 24, false, 700);
      p.tile(art, i, x + 52, top + 6, 100);
      p.text(nail.finger, x + 52, top + 119, 10, p.ink, 98, true, 700);
      p.text(sizes[i] ? 'Tip size ' + sizes[i] : nail.shape, x + 52, top + 135, 10, p.ink, 98, true);
    });
    y += 335;
  } else if (layout === 2) {
    const focus = nails.reduce((best, nail, i) => nail.layers.length > nails[best].layers.length ? i : best, 0);
    p.box(34, y, 544, 202, p.tint, 14);
    p.text('Accent study', 52, y + 45, 26, p.ink, 275, false, 700, true);
    p.text(nails[focus].finger, 52, y + 76, 14, p.accent, 280, false, 700);
    p.text(join([nails[focus].shape, nails[focus].length + ' in', nails[focus].polish?.finish]),
      52, y + 99, 12, p.ink, 280);
    p.text('Set colors', 52, y + 136, 11, p.accent, 240, false, 700);
    [...new Set(nails.map(n => n.polish?.colorHex).filter(Boolean))].forEach((color, i) =>
      p.box(52 + 28*i, y + 148, 24, 24, color, 12));
    p.tile(art, focus, 427, y + 5, 168);
    p.text(nails[focus].finger, 427, y + 187, 10, p.ink, 88, true);
    p.tile(art, (focus + 5) % 10, 518, y + 23, 150);
    p.text(nails[(focus + 5) % 10].finger, 518, y + 187, 10, p.ink, 90, true);
    p.hands(art, 49, y + 211, 510, 218);
    y += 438;
  } else {
    p.hands(art, 34, y, 360, 266);
    p.box(405, y, 173, 267, p.tint, 5);
    p.text('Technical specifications', 415, y + 22, 12, p.ink, 153, false, 700);
    nails.forEach((nail, i) => {
      const top = y + 46 + i*21 + (i >= 5 ? 8 : 0);
      p.text(nail.finger, 415, top, 9, p.accent, 66, false, 700);
      p.text(nail.shape + ' / ' + nail.length + ' in', 482, top, 9, p.ink, 87);
    });
    y += 280;
  }
  if (reference) {
    p.box(34, y, 544, 86, p.tint, 5);
    p.link(reference, 41, y + 3, 80, [34, y, 544, 86]);
    p.text('Scan or tap for the artist reference', 139, y + 37, 13, p.accent, 415, false, 700);
    p.text(new URL(reference).hostname, 139, y + 59, 11, p.ink, 410);
    y += 96;
  }
  const lines = value => value?.trim() ? p.wrap(value, 10.5, 508) : [];
  const bases = new Set(nails.map(n => n.polish && join([n.polish.finish, n.polish.colorHex])).filter(Boolean));
  const instructions = (steps || '').split(/\r?\n/).filter(step => step.trim());
  const numbered = layout === 1 && instructions.length <= 20;
  if (numbered) {
    instructions.forEach((step, i) => {
      section('Step ' + String(i + 1).padStart(2, '0'), lines(step.replace(/^\s*\d+[.)]\s+/, '')));
    });
  }
  section('Material recipe', [...lines([...bases].join('   /   ')), ...lines(materials)]);
  section('Set notes', lines(notes));
  if (!numbered) section('Application sequence', lines(steps));
  const recipes = nails.map((nail, i) => {
    const info = join([nail.shape, nail.length + ' in', sizes[i] && 'Tip size ' + sizes[i],
      nail.polish ? join([nail.polish.finish, nail.polish.colorHex]) : 'Bare']);
    const rows = nail.layers.flatMap((layer, j) => lines(`${j + 1}.  ${layerRecipe(layer)}`));
    rows.push(...lines(fingers[i]));
    if (!rows.length) rows.push('No added artwork');
    return { title: nail.finger + '    /    ' + info, rows, height: 36 + 15 * rows.length };
  });
  // Move a complete hand to the next sheet if it fits there. Long recipes
  // may still flow across sheets using the continued section heading.
  for (const hand of [recipes.slice(0, 5), recipes.slice(5)]) {
    const height = hand.reduce((sum, entry) => sum + entry.height, 0);
    if (height <= 619 && y + height > 745) start();
    for (const recipe of hand) {
      if (recipe.height <= 619 && y + recipe.height > 745) start();
      section(recipe.title, recipe.rows);
    }
  }
  pages.forEach((page, i) => {
    page.box(34, 755, 544, 1, page.tint);
    page.text('AnitaSet    /    Artist reference', 34, 774, 10, page.accent, 360, false, 700);
    page.text(`Page ${i + 1} of ${pages.length}`, 500, 774, 10, page.ink, 79);
  });
  return pages;
}

export function pngBlob(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed')), 'image/png'));
}

export async function pdfBlob(pages, title) {
  const { PDFDocument, PDFName, PDFString, StandardFonts, rgb } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  pdf.setCreator('AnitaSet');
  const fonts = await Promise.all([StandardFonts.Helvetica, StandardFonts.HelveticaBold].map(name => pdf.embedFont(name)));
  const canvas = document.createElement('canvas');
  for (const sheet of pages) {
    const { width, height, annotation: link } = sheet;
    const page = pdf.addPage([width, height]);
    const vector = [];
    sheet.render(canvas, vector);
    const image = await pdf.embedJpg(canvas.toDataURL('image/jpeg', .98));
    page.drawImage(image, { x: 0, y: 0, width, height });
    await image.embed();
    for (const { str, x, y, actual, weight, color, size } of vector) {
      const font = fonts[weight === 700 ? 1 : 0];
      const measured = font.widthOfTextAtSize(str, size);
      const fit = Math.min(1, actual / measured);
      page.drawText(str, { x, y: height - y, font, size: size * fit,
        color: rgb(...color.slice(1).match(/../g).map(part => parseInt(part, 16) / 255)) });
    }
    if (link) {
      const [x, y, w, h] = link.area;
      const annotation = pdf.context.obj({ Type: 'Annot', Subtype: 'Link',
        Rect: [x, height - y - h, x + w, height - y], Border: [0, 0, 0],
        A: { Type: 'Action', S: 'URI', URI: PDFString.of(link.href.replace(/[()]/g, encode => encode === '(' ? '%28' : '%29')) } });
      page.node.set(PDFName.of('Annots'), pdf.context.obj([pdf.context.register(annotation)]));
    }
  }
  return new Blob([await pdf.save({ useObjectStreams: false })], { type: 'application/pdf' });
}
