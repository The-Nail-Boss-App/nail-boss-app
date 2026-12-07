import { gemCatalog } from './GemCatalog';
import { GemArtwork } from './GemArtwork';
import { chainLinks } from './ChainPen';
import { CreativeModeSelector, CreativeSlider } from './StudioPrimitives';
import { isArtworkColor } from './artworkColor';

const stones = gemCatalog.filter(asset => !asset.stones);
const catalog = new Map(stones.map(asset => [asset.id, asset]));
export const defaultRhinestoneBrush = {
  palette: [{ id: 'rhinestone-clear-round', color: '#DCEAFF' }],
  color: '#DCEAFF', colors: 'same', layout: 'row', order: 'alternate', width: 8, spacing: 120,
};

export const rhinestoneApplication = {
  kind: 'anitaset.rhinestone-brush', version: 1, name: 'Rhinestone Brush', maxWidth: 24, maxTrackWidth: 24,
  validSettings: settings => {
    try {
      const palette = JSON.parse(settings.palette);
      return Array.isArray(palette) && palette.length >= 1 && palette.length <= 3 &&
        palette.every(({ id, color }) => catalog.has(id) && isArtworkColor(color)) &&
        ['same', 'mixed'].includes(settings.colors) && ['row', 'scatter'].includes(settings.layout) &&
        ['alternate', 'shuffle'].includes(settings.order) &&
        Number.isInteger(settings.spacing) && settings.spacing >= 100 && settings.spacing <= 250;
    } catch { return false; }
  },
  tracks: stroke => [{ ...stroke, rhinestones: true }],
};

export function RhinestoneMarks({ track, bounds }) {
  const { settings } = track;
  const palette = JSON.parse(settings.palette);
  const size = bounds.width * track.width / 100;
  const links = chainLinks(track.points, bounds, size * settings.spacing / 100);
  return <g data-rhinestone-stroke="">
    {links.map(({ x, y, angle }, index) => {
      const mix = ((Math.imul(index + 1, 2654435761) >>> 0) / 4294967296);
      const item = palette[settings.order === 'shuffle' ? Math.floor(mix * palette.length) : index % palette.length];
      const offset = settings.layout === 'scatter' ? (mix - .5) * 1.5 * size : 0;
      const tint = settings.colors === 'same' ? track.color : item.color;
      return <g key={index} transform={`translate(${x} ${y}) rotate(${angle}) translate(0 ${offset}) scale(${size / 82})`}
        style={{ filter: 'drop-shadow(1px 3px 2px #170c22a0)' }}>
        <GemArtwork asset={catalog.get(item.id)} colors={{ center: tint, facets: tint }} />
      </g>;
    })}
  </g>;
}

export function RhinestoneControls({ value, onChange }) {
  const update = patch => onChange({ ...value, ...patch });
  const edit = (index, patch) => update({ palette: value.palette.map((item, i) => i === index ? { ...item, ...patch } : item) });
  const choices = (label, key, options) => <CreativeModeSelector label={label} value={value[key]}
    options={options.map(([id, text]) => ({ value: id, label: text }))} onChange={id => update({ [key]: id })} />;
  return <fieldset><legend>Rhinestone Brush</legend>
    {choices('Stone colors', 'colors', [['same', 'Same Color'], ['mixed', 'Mixed Colors']])}
    {value.colors === 'same' && <label>Shared color <input type="color" aria-label="Shared color"
      value={value.color} onChange={event => update({ color: event.target.value })} /></label>}
    {value.palette.map((item, index) => <div key={index}>
      <label>Stone {index + 1} <select value={item.id} onChange={event => edit(index, { id: event.target.value })}>
        {stones.map(stone => <option key={stone.id} value={stone.id}>{stone.name}</option>)}
      </select></label>
      {value.colors === 'mixed' && <label>Stone {index + 1} color <input type="color" value={item.color}
        onChange={event => edit(index, { color: event.target.value })} /></label>}
      {value.palette.length > 1 && <button type="button" className="studio-creative-action"
        aria-label={`Remove stone ${index + 1}`} onClick={() => update({ palette: value.palette.filter((_, i) => i !== index) })}>Remove</button>}
    </div>)}
    {value.palette.length < 3 && <button type="button" className="studio-creative-action" onClick={() => update({
      palette: [...value.palette, { id: 'gem-marquise', color: '#EDB750' }],
    })}>Add Stone</button>}
    {choices('Gem layout', 'layout', [['row', 'Single Row'], ['scatter', 'Scatter']])}
    {value.palette.length > 1 && choices('Gem order', 'order', [['alternate', 'Alternate'], ['shuffle', 'Shuffle']])}
    {[['width', 'Stone Size', 3, 24], ['spacing', 'Spacing', 100, 250]].map(([key, label, min, max]) =>
      <CreativeSlider key={key} label={label} aria-label={label} min={min} max={max}
        value={value[key]} valueLabel={value[key] + '%'} onChange={event => update({ [key]: event.target.valueAsNumber })} />)}
  </fieldset>;
}
