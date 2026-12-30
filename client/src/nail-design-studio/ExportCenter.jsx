import { withPngSoftware } from "./pngSoftware";
import { useEffect, useMemo, useRef, useState } from 'react';
import { nailPng } from './NailPng';
import { cardLayouts, printLayouts, blueprint, checkedLink, clientCard, layerRecipe, pdfBlob, pngBlob } from './exportDocuments';
import './ExportCenter.css';
import { PresentationDesigner } from './PresentationDesigner';
import { drawPresentation, initialPresentation } from './presentation';

import {drawHand,prepareHand,portrait} from './hand';
import {initialMockup, photoKey, poses} from './mockups';
import MockupOptions from './MockupOptions';

const formats = { designer: 'Presentation Designer', hand: 'Hand & Toe Mockups', card: 'Client Card', blueprint: 'Nail Blueprint' };

function Field({ label, value, onChange, multiline, maxLength = 60, ...props }) {
  const Input = multiline ? 'textarea' : 'input';
  return <label>{label}<Input {...props} maxLength={maxLength} value={value ?? ''}
    onChange={event => onChange(event.target.value)} /></label>;
}

async function picture(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

function PngPreview({ image }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext('2d').drawImage(image, 0, 0);
  }, [image]);
  return <canvas ref={ref} className="ec-png" aria-label="PNG preview" />;
}

function PagePreview({ page, thumbnail = false }) {
  const ref = useRef(null);
  useEffect(() => { page.render(ref.current, null, thumbnail ? .32 : undefined); }, [page, thumbnail]);
  return <canvas ref={ref} aria-hidden={thumbnail} aria-label={thumbnail ? undefined : "Export preview"} />;
}

export function ExportCenter({ stage, name, artist, fields, onChange, activeIndex, nails, onClose }) {
  const dialog = useRef(null);
  const touch = useRef(null);
  const [format, setFormat] = useState('designer');
  const [scope, setScope] = useState('set');
  const [original, setOriginal] = useState(true);
  const [background, setBackground] = useState('transparent');
  const [customColor, setCustomColor] = useState('#fff8f4');
  const [finger, setFinger] = useState(activeIndex);
  const [pageIndex, setPage] = useState(0);
  const [art, setArt] = useState(null);
  const [texture, setTexture] = useState(null);
  const [secondaryLogo, setSecondaryLogo] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const designer = format === 'designer';
  const hand = format === 'hand';
  const [photo, setPhoto] = useState(null);
  const logo = hand ? photo?.logo : secondaryLogo;
  const [options, updateMockup] = useState(initialMockup);
  const plate = photoKey(options);
  const {pose, model, side} = options;
  useEffect(() => {
    if (!hand) return;
    let active = true;
    setPhoto(null);
    Promise.all([picture('/mockups/' + plate + '.webp'), picture('/mockups/light.png'), picture('/anitaset-logo-main.png')])
      .then(([image, light, logo]) => { if (active) setPhoto({ plate, image, light, logo }); })
      .catch(() => { if (active) setPhoto(false); });
    return () => { active = false; };
  }, [hand, plate, attempt]);
  const backdrop = useMemo(() => {
    if (!hand || photo?.plate !== plate) return null;
    try { return portrait(photo.image, plate, options.tone); } catch { return false; }
  }, [hand, photo, plate, options.tone]);
  const plain = designer && original;
  const styled = designer && !original;
  const single = designer && scope === 'single';
  const [setLayout, updateSet] = useState(() => fields.presentation ?? initialPresentation());
  const [nailLayout, updateNail] = useState(() => fields.nailPresentation ?? initialPresentation(true));
  const presentation = single ? nailLayout : setLayout;
  const [caption, setCaption] = useState(fields.presentationTitle ?? name ?? '');
  const [credit, setCredit] = useState(fields.presentationArtist ?? fields.artist ?? artist ?? '');
  function close() {
    onChange(prev => ({ ...prev, presentation: setLayout, nailPresentation: nailLayout, presentationTitle: caption, presentationArtist: credit }));
    onClose();
  }
  const card = format === 'card';
  // Only Original sends a background to the PNG renderer. Every composition
  // and document needs the unmodified transparent source tiles.
  const bg = plain ? (background === 'custom' ? customColor : background) : 'transparent';
  const key = single ? 'nail-' + activeIndex : 'set';
  const renderKey = hand ? 'mockup' : key + bg;
  const linkField = card ? 'booking' : 'reference';
  const href = designer || hand ? '' : checkedLink(fields[linkField]);
  const documentFormat = card || format === 'blueprint';
  const titleKey = card ? 'cardTitle' : 'blueprintTitle';
  const defaultTitle = name || 'Untitled Design';
  const title = documentFormat ? (fields[titleKey] ?? defaultTitle).trim() : defaultTitle;
  const fingers = fields.fingers ?? [];
  const sizes = fields.sizes ?? {};
  const pendingSizes = nails.filter(n => {
    const entry = sizes[n.finger];
    return entry && (entry.shape !== n.shape || entry.length !== n.length);
  });
  const reviewRequired = format === 'blueprint' && pendingSizes.length > 0;
  function confirmSize(n, value) {
    onChange(prev => {
      const updated = { ...prev.sizes };
      if (value.trim()) updated[n.finger] = { value, shape: n.shape, length: n.length };
      else delete updated[n.finger];
      return { ...prev, sizes: updated };
    });
  }
  const displayArtist = fields.artist ?? artist ?? '';
  const change = (field, value) => onChange(prev => ({ ...prev, [field]: value }));
  const editFinger = (field, value) => {
    const list = [...(fields[field] ?? [])];
    list[finger] = value;
    change(field, list);
  };

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  useEffect(() => {
    let mounted = true;
    picture('/export-textures.webp').then(image => {
      if (mounted) setTexture(image);
    }).catch(() => { if (mounted) setTexture(false); });
    picture('/anitaset-logo-secondary.png').then(image => {
      if (mounted) setSecondaryLogo(image);
    }).catch(() => { if (mounted) setSecondaryLogo(false); });
    return () => { mounted = false; };
  }, [attempt]);
  useEffect(() => {
    let mounted = true;
    setFailed(false);
    setArt(null);
    const ids = single ? [activeIndex] : Array.from({ length: 10 }, (_, i) => i);
    const nodes = ids.map(i => stage.current.querySelector(`svg[data-export-index="${i}"]`));
    let geometry;
    const raised = hand ? [] : null;
    const finishes = hand ? [] : null;
    nailPng(nodes, bg, single ? undefined : boxes => { geometry = boxes; }, raised, finishes).then(async blob => {
      if (!mounted) return;
      const url = URL.createObjectURL(blob);
      try {
        const image = await picture(url);
        if (mounted) setArt({ image, blob, renderKey, geometry, raised, finishes });
      } finally { URL.revokeObjectURL(url); }
    }).catch(() => { if (mounted) setFailed(true); });
    return () => { mounted = false; };
  }, [activeIndex, stage, single, bg, renderKey, hand, attempt]);

  const layoutKey = format + 'Layout';
  const themeKey = format + 'Theme';
  const layout = fields[layoutKey] ?? 0;
  const theme = fields[themeKey] ?? 'original';
  const decorated = card && fields.pattern !== false;
  const tiles = useMemo(() => {
    if (!hand || photo?.plate !== plate || art?.renderKey !== renderKey) return null;
    try { return prepareHand(art, {pose, model, side}, nails, photo.light); } catch { return false; }
  }, [hand, art, renderKey, photo, plate, pose, model, side, nails]);
  const ready = (!hand || (Boolean(backdrop) && Boolean(tiles))) && (!decorated || Boolean(texture)) && art?.renderKey === renderKey && (plain || Boolean(logo));
  const details = useMemo(() => {
    if (!card || fields.showDetails === false) return null;
    const distinct = values => [...new Set(values.filter(Boolean))];
    const list = values => distinct(values).join(' / ');
    return {
      shapes: list(nails.map(n => n.shape)),
      lengths: list(nails.map(n => n.length + ' in')),
      finishes: list(nails.map(n => n.polish?.finish)),
      colors: distinct(nails.map(n => n.polish?.colorHex)),
      occasion: fields.occasion, appointment: fields.appointment, contact: fields.contact,
    };
  }, [card, nails, fields.showDetails, fields.occasion, fields.appointment, fields.contact]);
  const thumbnails = useMemo(() => {
    if (!ready || designer || hand) return [];
    return (card ? cardLayouts : printLayouts).map((label, index) => {
      const sample = { layout: index, theme, title: 'Design', artist: 'AnitaSet' };
      return card ? clientCard(art.image, logo, { ...sample, details, texture: decorated && texture })[0]
        : blueprint(art.image, logo, nails, { ...sample, sizes: [], fingers: [] })[0];
    });
  }, [ready, designer, hand, card, art, logo, theme, decorated, texture, nails, details]);
  const pages = useMemo(() => {
    if (hand && ready) return [{ render: canvas => drawHand(canvas, backdrop, tiles, logo) }];
    if (!ready || designer || hand) return [];
    const common = { title, artist: displayArtist, theme, layout };
    // Keep artist-only fields out of the client card, including PDF metadata.
    return card ? clientCard(art.image, logo, {
      ...common, details, texture: decorated && texture, booking: href, price: fields.price, duration: fields.duration, message: fields.message,
    }) : blueprint(art.image, logo, nails, {
      ...common, reference: href, steps: fields.steps, notes: fields.notes, materials: fields.materials,
      sizes: nails.map(n => {
        const entry = fields.sizes?.[n.finger];
        return entry?.shape === n.shape && entry.length === n.length ? entry.value : '';
      }), fingers: fields.fingers ?? [],
    });
  }, [ready, designer, hand, card, title, displayArtist, fields, href, art, logo, nails, layout, theme, texture, decorated, details, backdrop, tiles]);
  const page = Math.min(pageIndex, Math.max(0, pages.length - 1));

  async function download(ext) {
    if (!ready || busy || href === null || reviewRequired) return;
    setBusy(true);
    setError('');
    try {
      let blob = art.blob;
      if (ext === 'pdf') blob = await pdfBlob(pages, [title, formats[format]].filter(Boolean).join(' · '));
      else if (card || styled || hand) {
        const canvas = document.createElement('canvas');
        if (styled) drawPresentation(canvas, art.image, logo, presentation, { title: caption, artist: credit });
        else pages[0].render(canvas);
        blob = await pngBlob(canvas);
      }
      if (ext === "png" && ((plain && background === "transparent") || (styled && presentation.transparent))) {
        blob = await withPngSoftware(blob);
      }
      if (!dialog.current) return;
      const anchor = document.createElement('a');
      const url = URL.createObjectURL(blob);
      anchor.href = url;
      const mockupName = [poses[pose], pose === 'check' && model, !['flat','both'].includes(pose) && (side ? 'Right' : 'Left'), 'Tone-0'+(options.tone+1)]
        .filter(Boolean).join('-').replace(/ /g, '-');
      const suffix = hand ? mockupName : plain ? key : formats[format].replace(' ', '-') + (single ? '-' + key : '');
      const fileTitle = documentFormat ? title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')
        : title.replace(/[^a-z0-9]+/gi, '-');
      anchor.download = ['AnitaSet', fileTitle, suffix].filter(Boolean).join('-') + '.' + ext;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      setError('This download could not be created. Try again.');
    } finally { setBusy(false); }
  }
  const field = (id, label, options = {}) => <Field label={label} value={fields[id]}
    onChange={value => change(id, value)} {...options} />;
  const move = amount => setFinger(i => (i + amount + 10) % 10);
  const nail = nails[finger];
  const loadError = (hand && (photo === false || backdrop === false || tiles === false)) || (decorated && texture === false) || failed || (!plain && logo === false);
  const artworkControls = <div className="pd-source">
    <label>Artwork<select value={scope} onChange={e => { setScope(e.target.value); setError(''); }}>
      <option value="set">Full set</option>
      <option value="single">Active nail · {nails[activeIndex].finger}</option>
    </select></label>
    <div className="pd-mode" role="group" aria-label="Presentation style">
      <button type="button" aria-pressed={original} onClick={() => {
        setOriginal(true); setBackground('transparent'); setError('');
      }}>Original</button>
      <button type="button" aria-pressed={!original}
        onClick={() => { setOriginal(false); setError(''); }}>Customize</button>
    </div>
  </div>;
  return <dialog ref={dialog} aria-label="Export Center" className="export-center"
    onCancel={event => { event.preventDefault(); if (!busy) close(); }}>
    <div className="ec-header">
      <h2>Export Center</h2>
      <button type="button" aria-label="Close Export Center" disabled={busy} onClick={close}>×</button>
    </div>
    <nav aria-label="Export format">{Object.entries(formats).map(([id, label]) =>
      <button key={id} type="button" disabled={busy} aria-pressed={format === id}
        onClick={() => { dialog.current.querySelectorAll('.ec-content, fieldset').forEach(node => { node.scrollTop = 0; }); setFormat(id); setPage(0); setError(''); }}>{label}</button>)}</nav>
    {styled && ready ? <PresentationDesigner key={scope} controls={artworkControls} image={art.image} logo={logo} nails={nails}
      title={caption} artist={credit} state={presentation} update={single ? updateNail : updateSet} busy={busy}
      editTitle={setCaption} editArtist={setCredit} /> : <div className={hand ? "ec-content ec-hand" : "ec-content"}>
      <section className="ec-preview" aria-label="Live preview">
        {loadError ? <div role="alert">Could not render all artwork. Check your connection and try again.
          <button type="button" onClick={() => setAttempt(i => i + 1)}>Retry</button></div>
          : !ready ? <p role="status">Rendering your nails…</p>
          : plain ? <PngPreview image={art.image} /> : <PagePreview page={pages[page]} />}
        {pages.length > 1 && <div className="ec-move">
          <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
          <span aria-live="polite">{page + 1} / {pages.length}</span>
          <button type="button" disabled={page + 1 === pages.length} onClick={() => setPage(page + 1)}>Next</button>
        </div>}
      </section>
      <fieldset disabled={busy}>
        <legend>{hand ? 'Mockup options' : card ? 'Client booking details' : designer ? 'Presentation Designer' : 'Artist instructions'}</legend>
        {hand ? <MockupOptions options={options} update={updateMockup} /> : designer ? <>
          {artworkControls}
          {plain ? <>
            <label>Background<select value={background} onChange={e => setBackground(e.target.value)}>
              <option value="transparent">Transparent</option><option value="#ffffff">White</option>
              <option value="#808080">Gray</option><option value="#000000">Black</option>
              <option value="custom">Custom color</option>
            </select></label>
            {background === 'custom' && <label>Background color<input type="color" value={customColor}
              onChange={e => setCustomColor(e.target.value)} /></label>}
            <p>PNG · {single ? '480 × 960' : '2400 × 1920'} px</p>
            <p>Original keeps your Studio artwork free of captions, logos and added shadows.</p>
            <p>{single ? 'Choose Customize to position and style this nail.' :
              'Choose Customize for eight layouts, drag controls and your saved arrangements.'}</p>
          </> : !loadError && <p>Preparing the presentation…</p>}
        </> : <>
          <div className="ec-layouts" role="group" aria-label="Layout">
            {(card ? cardLayouts : printLayouts).map((label, index) =>
              <button key={label} type="button" aria-pressed={layout === index} onClick={() => {
                change(layoutKey, index);
                setPage(0);
                dialog.current.querySelector('.ec-content').scrollTop = 0;
              }}>
                {thumbnails[index] && <PagePreview page={thumbnails[index]} thumbnail />}
                {label}
              </button>)}
          </div>
          {card && <label className="ec-pattern"><input type="checkbox" checked={decorated}
            onChange={e => change('pattern', e.target.checked)} /> Decorative background</label>}
          {field(titleKey, 'Design title', { value: fields[titleKey] ?? defaultTitle, maxLength: 64 })}
          {field('artist', 'Artist or studio', { value: displayArtist, maxLength: 44 })}
          <label>Palette<select value={theme} onChange={e => change(themeKey, e.target.value)}>
            <option value="original">Layout colors</option><option value="pearl">Rose pearl</option><option value="ice">Ice blue</option><option value="lilac">Lilac</option>
          </select></label>
          {card ? <>
            <label className="ec-pattern"><input type="checkbox" checked={Boolean(details)}
              onChange={e => change('showDetails', e.target.checked)} /> Show design details and swatches</label>
            {details && <>
              {field('occasion', 'Occasion', { maxLength: 32 })}
              {field('appointment', 'Appointment', { maxLength: 32 })}
              {field('contact', 'Client-facing contact', { maxLength: 44 })}
            </>}
            <div className="ec-pair">
              {field('price', 'Price', { placeholder: 'From $85', maxLength: 24 })}
              {field('duration', 'Duration', { placeholder: '90 min', maxLength: 22 })}
            </div>
            {field('message', 'Client message or offer', { multiline: true, maxLength: 90 })}
          </> : <>
            {reviewRequired && <section aria-label="Tip sizes to review">
              <p>Review these tip sizes before downloading. The nail shape or length has changed.</p>
              {pendingSizes.map(n => <div key={n.finger} role="group" aria-label={n.finger}>
                <span>{n.finger} · {n.shape} · {n.length} in · Tip size {sizes[n.finger].value}</span>
                <button type="button" onClick={() => confirmSize(n, sizes[n.finger].value)}>Keep Size</button>
                <button type="button" onClick={() => confirmSize(n, '')}>Clear Size</button>
              </div>)}
            </section>}
            {field('materials', 'Tools and materials', { multiline: true, maxLength: 1600 })}
            {field('steps', 'Application sequence', { multiline: true, maxLength: 4000 })}
            {field('notes', 'Set notes', { multiline: true, maxLength: 4000 })}
            <section className="ec-detail" onTouchStart={e => { touch.current = e.touches[0]; }}
              onTouchEnd={e => {
                if (!touch.current) return;
                const dx = e.changedTouches[0].clientX - touch.current.clientX;
                const dy = e.changedTouches[0].clientY - touch.current.clientY;
                if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1);
                touch.current = null;
              }}>
              <div className="ec-move">
                <button type="button" aria-label="Previous nail" onClick={() => move(-1)}>‹</button>
                <select aria-label="Blueprint nail" value={finger} onChange={e => setFinger(Number(e.target.value))}>
                  {nails.map((item, index) => <option key={item.finger} value={index}>{item.finger}</option>)}
                </select>
                <button type="button" aria-label="Next nail" onClick={() => move(1)}>›</button>
              </div>
              <p>{nail.shape} · {nail.length} in · {nail.polish?.finish || 'Bare'}</p>
              {nail.layers.length > 0 && <ol>{nail.layers.map(layer => <li key={layer.id}>{layerRecipe(layer)}</li>)}</ol>}
              <Field label="Tip size" value={sizes[nail.finger]?.value ?? ''} maxLength={14} onChange={v => confirmSize(nail, v)} />
              <Field label="Finger notes" value={fingers[finger]} multiline maxLength={2000} onChange={v => editFinger('fingers', v)} />
            </section>
          </>}
          {field(linkField, card ? 'Booking link (optional)' : 'Artist reference link (optional)',
            { type: 'url', placeholder: 'https://', maxLength: 300, 'aria-invalid': href === null })}
          {href === null ? <p role="alert">Use a valid HTTPS link or leave this field empty.</p>
            : <p>{href ? 'The QR code and PDF link open ' + new URL(href).hostname : 'Add a link to include a scannable QR code.'}</p>}
          <small>Export edits stay here until you leave this design. Downloads are private until you share them.</small>
        </>}
      </fieldset>
    </div>}
    <div className="ec-footer">
      <span role="status">{busy ? 'Preparing file…' : error}</span>
      {(!designer && !hand && <button type="button" disabled={!ready || busy || href === null || reviewRequired} onClick={() => download('pdf')}>Download PDF</button>)}
      {(card || designer || hand) && <button type="button" disabled={!ready || busy || href === null} onClick={() => download('png')}>Download PNG</button>}
    </div>
  </dialog>;
}
