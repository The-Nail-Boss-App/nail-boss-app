import { useId, useRef } from 'react';

export const gelAsset = { id: 'molded-gel-v1', name: 'Molding Gel', tool: '3d-objects', size: .52 };
export const gelTools = [
  { name: 'Push / Pull', tip: 'M17 7H29V12Q25 15 17 12Z' },
  { name: 'Pinch edge', tip: 'M17 7H29L22 14Q19 15 17 12Z' },
  { name: 'Move bead', tip: 'M18 10L23 5L29 10L23 15Z' },
  { name: 'Smooth', tip: 'M17 7H28Q34 10 28 13H17Z' },
];

export function GelToolTip({ tool }) {
  return <svg viewBox="0 0 36 20" aria-hidden="true">
    <path d="M2 8H13V12H2Q0 10 2 8Z" fill="#b66195"/>
    <path d="M11 7H18V13H11Z" fill="#cbd2df" stroke="#65718b" strokeWidth=".8"/>
    <path d={tool.tip} fill="#f3d8ea" stroke="#704467" strokeWidth="1.2"/>
  </svg>;
}

const count = 48;
const maxSculptRadius = 250;
export function bead(shape) {
  if (shape !== 'tube') return Array(count).fill(21);
  const spine = Array.from({ length: 17 }, (_, index) => {
    const x = (index - 8) * 4;
    return { x, y: 8 * Math.sin(x / 16) };
  });
  return Array.from({ length: count }, (_, index) => {
    const angle = index * 2 * Math.PI / count;
    return spine.reduce((radius, point) => {
      const across = point.y * Math.cos(angle) - point.x * Math.sin(angle);
      if (Math.abs(across) >= 12) return radius;
      const along = point.x * Math.cos(angle) + point.y * Math.sin(angle);
      return Math.max(radius, along + Math.sqrt(144 - across ** 2));
    }, 3);
  });
}
export const validGel = gel => /^#[0-9a-f]{6}$/i.test(gel?.color) && Array.isArray(gel.radii) &&
  gel.radii.length === count && gel.radii.every(r => Number.isFinite(r) && r >= 3 && r <= maxSculptRadius);

export function sculpt(radii, start, end, mode) {
  return radii.map((radius, i) => {
    const angle = 2 * Math.PI * i / count;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const distance = Math.hypot(start.x - radius * dx, start.y - radius * dy);
    const influence = Math.exp(-distance * distance / 280);
    const displacement = (end.x - start.x) * dx + (end.y - start.y) * dy;
    const amount = Math.min(1, Math.hypot(end.x-start.x, end.y-start.y) / 4);
    const average = (radii[(i+count-2)%count] + radii[(i+2)%count]) / 2;
    const change = mode === 'Smooth' ? (average - radius) * amount :
      mode === 'Pinch edge' ? (displacement * .55 + (radius - average) * amount * .35 - 2 * amount) :
      displacement;
    return Math.max(3, Math.min(maxSculptRadius, radius + influence * change));
  });
}

export function GelSurface({ gel }) {
  const id = useId();
  if (!validGel(gel)) return null;
  const points = gel.radii.map((r,i) => [r*Math.cos(i*2*Math.PI/count), r*Math.sin(i*2*Math.PI/count)]);
  const midpoint = (a, b) => a.map((value, axis) => (value + b[axis]) / 2);
  const outline = 'M' + midpoint(points[count - 1], points[0]).join(' ') +
    points.map((point, i) => 'Q' + point.join(' ') + ' ' + midpoint(point, points[(i + 1) % count]).join(' ')).join('') + 'Z';
  const core = gel.radii.reduce((sum, radius) => sum + Math.min(35, radius), 0) / count;
  const ridge = points.map(([x, y], i) => {
    const radius = gel.radii[i];
    const inset = Math.min(.72, core / Math.max(radius, 1) * .65);
    return [x * inset, y * inset];
  });
  const rimLight = ridge.map(([x, y]) => `${x},${y}`).join(' ');
  return <g data-molded-gel="">
    <defs>
      <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={-core * .28} cy={-core * .34} r={core * 1.1}>
        <stop stopColor="#fff" stopOpacity=".64"/>
        <stop offset=".34" stopColor="#fff" stopOpacity=".22"/>
        <stop offset=".72" stopColor="#fff" stopOpacity="0"/>
        <stop offset="1" stopColor="#2b192a" stopOpacity=".23"/>
      </radialGradient>
      <filter id={id + '-contact'} x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="1.9"/>
      </filter>
    </defs>
    <path d={outline} transform="translate(1 2.4)" fill="#261322" opacity=".45"
      filter={`url(#${id}-contact)`} pointerEvents="none"/>
    <path d={outline} fill={gel.color} stroke="#30162b" strokeOpacity=".32" strokeWidth=".7"/>
    <path d={outline} fill={`url(#${id})`}/>
    <polygon points={rimLight} fill="#fff" opacity=".07" pointerEvents="none"/>
    <path d={`M${-core * .54} ${-core * .21} Q${-core * .21} ${-core * .67} ${core * .24} ${-core * .48}`}
      stroke="#fff" strokeWidth="1.25" strokeLinecap="round" fill="none" opacity=".32" pointerEvents="none"/>
  </g>;
}

export function SculptSurface({ bounds, path, clip, draft, setDraft, onEdit, mode, color, size, shape }) {
  const owner = useRef(null);
  const scale = bounds.width * gelAsset.size * size / 8400;
  const tool = gelTools.find(item => item.name === mode);
  const cursorSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36"><g transform="rotate(-44 30 10)"><path d="M1 8H13V12H1Z" fill="#b66195"/><path d="M11 7H18V13H11Z" fill="#cbd2df"/><path d="${tool.tip}" fill="#f3d8ea" stroke="#704467" stroke-width="1.2"/></g></svg>`;
  const cursor = !draft ? `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="10" fill="none" stroke="#231620" stroke-width="3"/><circle cx="16" cy="16" r="10" fill="none" stroke="#fff" stroke-width="1.4"/><circle cx="16" cy="16" r="2" fill="#ff75c7"/></svg>')}") 16 16, crosshair` : mode === "Move bead" ? "grab" : `url("data:image/svg+xml,${encodeURIComponent(cursorSvg)}") 29 10, crosshair`;
  const position = e => new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM().inverse());
  const center = draft && { x: bounds.x + bounds.width*draft.x, y: bounds.y + bounds.height*draft.y };
  const local = point => ({ x:(point.x-center.x)/scale, y:(point.y-center.y)/scale });
  const update = event => {
    const drag = owner.current;
    if (!drag || drag.id !== event.pointerId) return;
    const point = position(event);
    if (mode === 'Move bead') {
      const x = drag.original.x + (point.x - drag.start.x) / bounds.width;
      const y = drag.original.y + (point.y - drag.start.y) / bounds.height;
      const centerPoint = new DOMPoint(bounds.x + x * bounds.width, bounds.y + y * bounds.height);
      if (event.currentTarget.isPointInFill && !event.currentTarget.isPointInFill(centerPoint)) return;
      if (x === drag.next.x && y === drag.next.y) return;
      drag.next = { ...drag.next, x, y };
    } else {
      const next = local(point);
      const prev = drag.last;
      drag.last = next;
      const distance = Math.hypot(next.x - prev.x, next.y - prev.y);
      if (!distance) return;
      const steps = Math.min(48, Math.ceil(distance / 3));
      const sample = i => ({
        x: prev.x + (next.x - prev.x) * i / steps,
        y: prev.y + (next.y - prev.y) * i / steps,
      });
      let radii = drag.next.radii;
      for (let i = 0; i < steps; i++) radii = sculpt(radii, sample(i), sample(i + 1), mode);
      if (radii.every((radius, i) => radius === drag.next.radii[i])) return;
      drag.next = { ...drag.next, radii };
    }
    setDraft(drag.next);
  };
  const finish = event => {
    const drag = owner.current;
    if (!drag || drag.id !== event.pointerId) return;
    if (event.type === 'pointerup') update(event);
    owner.current = null;
    const { original, next } = drag;
    if (original.x !== next.x || original.y !== next.y ||
        original.radii.some((radius, index) => radius !== next.radii[index])) onEdit(original);
  };
  return <g clipPath={'url(#'+clip+')'}>
    {draft && <g transform={`translate(${center.x} ${center.y}) scale(${scale})`}><GelSurface gel={draft}/></g>}
    <path data-sculpt-surface="" d={path} fill="transparent" style={{ touchAction: 'none', cursor }} onClick={e=>e.stopPropagation()}
      onPointerDown={event => {
        if (event.button !== 0 || owner.current || event.shiftKey || event.ctrlKey || event.metaKey) return;
        event.currentTarget.closest('[data-testid="nail-slot"]')?.focus({ preventScroll: true });
        event.stopPropagation();
        const point = position(event);
        if (!draft) {
          onEdit(null);
          setDraft({ color, radii: bead(shape), x: (point.x - bounds.x) / bounds.width, y: (point.y - bounds.y) / bounds.height });
          return;
        }
        owner.current = { id: event.pointerId, last: local(point), start: point, original: draft, next: draft };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={update} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} />
  </g>;
}
