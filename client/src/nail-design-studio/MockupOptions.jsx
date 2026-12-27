import { models, poses, services, tones } from './mockups';

export default function MockupOptions({ options, update }) {
  const { service, pose, model, tone, side } = options;
  const choices = services[service];
  const change = (changes) => update((prev) => ({ ...prev, ...changes }));
  const pair = pose === 'flat' || pose === 'both';
  const source =
    pose === 'perfume'
      ? 'index finger'
      : pose === 'clutch'
        ? 'thumb'
        : pose === 'close'
          ? 'big toe'
          : 'set';
  return (
    <>
      <div role="group" aria-label="Service" className="ec-services">
        {Object.keys(services).map((name) => (
          <button
            type="button"
            key={name}
            aria-pressed={name === service}
            onClick={() => change({ service: name, pose: services[name][0] })}
          >
            {name}
          </button>
        ))}
      </div>
      {choices.length > 1 && (
        <label>
          Pose
          <select value={pose} onChange={(e) => change({ pose: e.target.value })}>
            {choices.map((id) => (
              <option key={id} value={id}>
                {poses[id]}
              </option>
            ))}
          </select>
        </label>
      )}
      {pose === 'check' && (
        <label>
          Hand model
          <select value={model} onChange={(e) => change({ model: e.target.value })}>
            {Object.entries(models).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="ec-tones" role="group" aria-label="Skin tone">
        {tones.map((rgb, index) => (
          <button
            type="button"
            key={index}
            aria-pressed={tone === index}
            aria-label={'Tone 0' + (index + 1)}
            onClick={() => change({ tone: index })}
          >
            <span style={{ backgroundColor: 'rgb(' + rgb.join(',') + ')' }} />0{index + 1}
          </button>
        ))}
      </div>
      {pair ? (
        <p>All ten Studio nails</p>
      ) : (
        <label>
          Studio artwork
          <select value={side} onChange={(e) => change({ side: Number(e.target.value) })}>
            <option value="0">Left {source}</option>
            <option value="1">Right {source}</option>
          </select>
        </label>
      )}
      <small>
        {pose === 'combo'
          ? 'Matching Mani-Pedi · Same artwork on hands and feet. '
          : service === 'Pedicure'
            ? 'Studio artwork fitted to short toenails. '
            : pose === 'check' && model === 'kids'
              ? 'Short natural nails. '
              : ''}
        PNG · 2244 × 2804 px
      </small>
    </>
  );
}
