import { CreativeModeSelector, CreativeSlider } from './StudioPrimitives';

export const embossPatterns = {
  braid: { name: 'Cable-knit braid', lines: [
    [[-.16,-.57],[-.17,-.43],[0,-.28],[.17,-.13],[.17,.01],[0,.15],[-.17,.30],[-.17,.44],[0,.57]],
    [[.16,-.57],[.17,-.43],[.06,-.33]], [[-.06,-.23],[-.17,-.13],[-.17,.01],[-.06,.10]],
    [[.06,.20],[.17,.30],[.17,.44],[.06,.54]],
    [[-.28,-.57],[-.28,.57]], [[.28,-.57],[.28,.57]],
  ] },
  ribs: { name: 'Ribbed rows', lines: [-.24,-.08,.08,.24].map(x => [[x,-.55],[x,.55]]) },
  diamonds: { name: 'Knit diamonds', lines: [-.3,.3].map(y =>
    [[0,y-.25],[.22,y],[0,y+.25],[-.22,y],[0,y-.25]]) },
  heart: { name: 'Stitched heart', lines: [
    [[0,-.16],[-.09,-.26],[-.21,-.27],[-.30,-.19],[-.29,-.06],[-.19,.08],[0,.25],
      [.19,.08],[.29,-.06],[.30,-.19],[.21,-.27],[.09,-.26],[0,-.16]],
    [[-.11,-.12],[-.15,-.06]], [[-.05,-.06],[-.09,0]], [[.01,0],[-.03,.06]],
    [[.07,.06],[.03,.12]],
  ] },
};

export const embossApplication = {
  kind: 'anitaset.embossing', version: 1, name: 'Embossing', maxWidth: 16, maxTrackWidth: 16,
  validSettings: settings => settings.mode === 'freehand' || (
    settings.mode === 'preset' && Object.hasOwn(embossPatterns, settings.preset) &&
    settings.aspect >= .25 && settings.aspect <= 30 &&
    Number.isFinite(settings.rotation) && Math.abs(settings.rotation) <= 180 &&
    settings.size > 0 && settings.size <= 1),
  tracks: stroke => {
    const { mode, preset, aspect, rotation, size } = stroke.settings;
    if (mode === 'freehand') return [{ ...stroke, emboss: true }];
    const origin = stroke.points[0];
    const radians = rotation * Math.PI / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    return embossPatterns[preset].lines.map(line => ({
      ...stroke, emboss: true, points: line.map(([x, y]) => ({
        x: origin.x + size * (x * cos - y * sin),
        y: origin.y + size * (x * sin + y * cos) / aspect,
      })),
    }));
  },
};

export function EmbossColor({ label, value, onChange }) {
  return <label>{label} <input type="color" aria-label={label} value={value}
    onChange={event => onChange(event.target.value.toUpperCase())} /></label>;
}

export function EmbossingControls({ mode, onMode, color, onColor, width, onWidth, onPreset, notice, managing }) {
  return <section className="nail-design-studio__effect-creative" aria-label="Embossing controls">
    <CreativeModeSelector label="Embossing mode" value={mode} onChange={onMode}
      options={[{ value: 'freehand', label: 'Freehand' }, { value: 'preset', label: 'Presets' }]} />
    <EmbossColor label="Embossing color" value={color} onChange={onColor} />
    <CreativeSlider label="Embossing thickness" aria-label="Embossing thickness" min={2} max={16} step={1}
      value={width} valueLabel={`${width}%`} onChange={event => onWidth(event.target.valueAsNumber)} />
    {mode === 'freehand' ? <p>{managing ? 'Close Manage Layers to draw.' : 'Draw on the nail to add raised gel.'}</p> :
      <div className="studio-foil-inspector">{Object.entries(embossPatterns).map(([id, pattern]) =>
        <button key={id} type="button" onClick={() => onPreset(id)}>{pattern.name}</button>)}</div>}
    {notice && <p role="status">{notice}</p>}
  </section>;
}
