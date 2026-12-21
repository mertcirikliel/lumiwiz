import { hexToRgb, kelvinToRgb, rgbToHex, toCss } from '../color.js';
import { Icon } from './Icon.jsx';

const SWATCHES = [
  { name: 'Amber', change: { rgb: [255, 122, 30] } },
  { name: 'Red', change: { rgb: [255, 40, 50] } },
  { name: 'Green', change: { rgb: [60, 220, 110] } },
  { name: 'Blue', change: { rgb: [50, 120, 255] } },
  { name: 'Purple', change: { rgb: [160, 60, 255] } },
];

export function Toggle({ checked, onChange, label, disabled }) {
  return (
    <button type="button" role="switch" className="toggle" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

function Slider({ icon, label, value, text, min, max, step = 1, track, disabled, onChange }) {
  const fill = `${((value - min) / (max - min)) * 100}%`;
  return (
    <label className="slider">
      <span className="slider-icon">
        <Icon name={icon} size={22} />
      </span>
      <span className="slider-body">
        <span className="slider-text">
          <span>{label}</span>
          <span>{text}</span>
        </span>
        <input
          type="range"
          className={track ? 'range range-track' : 'range'}
          style={{ '--fill': fill, '--track': track }}
          {...{ min, max, step, value, disabled }}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      </span>
    </label>
  );
}

/** Brightness, white temperature and color for one light. Shows only what the light supports. */
export function Controls({ light, onChange }) {
  const { state, features, kelvin, online } = light;
  const [min, max] = kelvin;
  const temp = Math.min(max, Math.max(min, state.temp ?? 2700));
  const whiteTrack = `linear-gradient(90deg, ${[min, (min + max) / 2, max].map((k) => toCss(kelvinToRgb(k))).join(', ')})`;

  return (
    <div className="controls">
      {features.dimming && (
        <Slider
          icon="sun"
          label="Brightness"
          text={`${state.dimming ?? 100}%`}
          value={state.dimming ?? 100}
          min={10}
          max={100}
          disabled={!online}
          onChange={(dimming) => onChange({ dimming })}
        />
      )}
      {features.temp && (
        <Slider
          icon="thermometer"
          label="Color temperature"
          text={state.temp ? `${state.temp}K` : '–'}
          value={temp}
          min={min}
          max={max}
          step={50}
          track={whiteTrack}
          disabled={!online}
          onChange={(value) => onChange({ temp: value })}
        />
      )}
      {features.color && (
        <div className="swatches">
          {SWATCHES.map(({ name, change }) => (
            <button
              key={name}
              type="button"
              className="swatch"
              style={{ '--color': toCss(change.rgb) }}
              aria-label={name}
              title={name}
              aria-pressed={String(state.rgb) === String(change.rgb)}
              disabled={!online}
              onClick={() => onChange(change)}
            />
          ))}
          <label className="swatch swatch-custom" title="Pick a color">
            <input
              type="color"
              aria-label="Pick a color"
              value={rgbToHex(state.rgb ?? [255, 255, 255])}
              disabled={!online}
              onChange={(event) => onChange({ rgb: hexToRgb(event.target.value) })}
            />
            <Icon name="palette" size={18} />
          </label>
        </div>
      )}
    </div>
  );
}
