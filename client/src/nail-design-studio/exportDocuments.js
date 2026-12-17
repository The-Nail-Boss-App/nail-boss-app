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
function sheet(width, height, scale, theme) {
  const [paper, ink, accent, tint] = themes[theme] || themes.pearl;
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
  const page = { width, height, paper, ink, accent, tint, box, text, wrap, logo, hands, link,
    render(canvas, vector) {
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      ctx.scale(scale, scale);
      commands.forEach(draw => draw(ctx, vector));
    },
  };
  return page;
}

export function clientCard(art, logo, { title, artist, theme, price, duration, message, booking }) {
  const page = sheet(540, 675, 2, theme);
  const { text, box, ink, paper, accent, tint } = page;
  box(0, 0, 540, 145, ink);
  page.logo(logo, 270, 5, 108);
  text(title, 270, 89, 37, paper, 486, true, 700, true);
  text(artist || 'Custom nail design', 270, 119, 15, '#ffffff', 468, true);
  page.hands(art, 27, 155, 484, 312);
  box(24, 482, 492, 1, tint);
  text(join([price, duration]), 270, 514, 19, accent, 480, true, 700);
  const copy = clean(message);
  let size = 15;
  while (size > 10 && page.wrap(copy, size, 474).length > 2) size--;
  page.wrap(copy, size, 474).forEach((line, index) => text(line, 270, 537 + index * 17, size, ink, 480, true));
  box(0, 570, 540, 105, ink);
  const cx = booking ? 216 : 270;
  text(booking ? 'Book this set' : 'Message me to book', cx, 620, 25, paper, 365, true, 700, true);
  text(booking ? 'Scan the code or tap the link in the PDF' : 'Include the design name in your message', cx, 645, 12, '#ffffff', 385, true);
  page.link(booking, 432, 578, 89, [0, 570, 540, 105]);
  return [page];
}

export function blueprint(art, logo, nails, fields) {
  const { title, artist, theme, reference, notes, materials, steps, fingers, sizes } = fields;
  const pages = [];
  let p, y;
  function start() {
    p = sheet(612, 792, 3, theme);
    pages.push(p);
    p.box(0, 0, 612, 56, p.ink);
    p.logo(logo, 306, 4, 131);
    p.text('NAIL BLUEPRINT   /   PRINT PROOF', 306, 77, 12, p.accent, 520, true, 700);
    p.text(title, 34, 110, 25, p.ink, 375, false, 700, true);
    p.text(artist, 420, 108, 11, p.ink, 154);
    y = 126;
  }
  function section(title, rows) {
    if (!rows.length) return;
    let index = 0;
    while (index < rows.length) {
      if (y + 49 > 745) start();
      p.box(34, y, 544, 21, p.tint, 4);
      p.text(title + (index ? '  (continued)' : ''), 44, y + 15, 11, p.accent, 520, false, 700);
      y += 35;
      while (index < rows.length && y <= 741) {
        p.text(rows[index++], 44, y, 10.5, p.ink, 522);
        y += 15;
      }
      y += 1;
    }
  }
  start();
  p.hands(art, 38, y, 536, 289);
  y += 300;
  if (reference) {
    p.box(34, y, 544, 86, p.tint, 5);
    p.link(reference, 41, y + 3, 80, [34, y, 544, 86]);
    p.text('Scan or tap for the artist reference', 139, y + 37, 13, p.accent, 415, false, 700);
    p.text(new URL(reference).hostname, 139, y + 59, 11, p.ink, 410);
    y += 96;
  }
  const lines = value => value?.trim() ? p.wrap(value, 10.5, 508) : [];
  const bases = new Set(nails.map(n => n.polish && join([n.polish.finish, n.polish.colorHex])).filter(Boolean));
  section('Material recipe', [...lines([...bases].join('   /   ')), ...lines(materials)]);
  section('Set notes', lines(notes));
  section('Application sequence', lines(steps));
  for (const [i, nail] of nails.entries()) {
    const info = join([nail.shape, nail.length + ' in', sizes[i] && 'Tip size ' + sizes[i],
      nail.polish ? join([nail.polish.finish, nail.polish.colorHex]) : 'Bare']);
    const rows = nail.layers.flatMap((layer, j) => lines(`${j + 1}.  ${layerRecipe(layer)}`));
    section(nail.finger + '    /    ' + info, [...rows, ...lines(fingers[i]), ...(!rows.length && !fingers[i]?.trim() ? ['No added artwork'] : [])]);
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
