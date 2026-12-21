import { SWATCHES, hexToRgb, lookName, rgbToHex } from '../looks.js';
import { Icon } from './Icon.jsx';

const WHITE_TRACK = 'linear-gradient(90deg, #ff7a1f, #ffb46a 35%, #e9e4e0 60%, #5b9dff)';

export function Slider({ value, min = 10, max = 100, step = 1, track, disabled, label, onChange }) {
  return (
    <input
      type="range"
      className={track ? 'range range-track' : 'range'}
      style={{ '--fill': `${((value - min) / (max - min)) * 100}%`, '--track': track }}
      aria-label={label}
      {...{ min, max, step, value, disabled }}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  );
}

export function WhiteSlider({ look, kelvin, ...props }) {
  const [min, max] = kelvin;
  const value = Math.min(max, Math.max(min, look.temp ?? 2700));
  return <Slider {...{ value, min, max }} step={50} track={WHITE_TRACK} label="Color temperature" {...props} />;
}

export function Swatches({ look, disabled, options = SWATCHES, onChange }) {
  const isActive = ({ change }) => (change.rgb ? String(change.rgb) === String(look.rgb) : !look.rgb && !look.sceneId && change.temp === look.temp);
  return (
    <div className="swatches">
      {options.map((swatch) => (
        <button
          key={swatch.name}
          type="button"
          className="swatch"
          style={{ '--color': swatch.color }}
          aria-label={swatch.name}
          title={swatch.name}
          aria-pressed={isActive(swatch)}
          disabled={disabled}
          onClick={() => onChange(swatch.change)}
        />
      ))}
      <label className="swatch swatch-custom" title="Pick any color">
        <input type="color" aria-label="Pick any color" value={rgbToHex(look.rgb ?? [255, 255, 255])} disabled={disabled} onChange={(event) => onChange({ rgb: hexToRgb(event.target.value) })} />
        <Icon name="more" size={20} />
      </label>
    </div>
  );
}

function ControlRow({ icon, label, text, children }) {
  return (
    <div className="control">
      <span className="tile tile-warm">
        <Icon name={icon} size={26} />
      </span>
      <div>
        <div className="control-text">
          <span>{label}</span>
          <span>{text}</span>
        </div>
        {children}
      </div>
    </div>
  );
}

/** The Quick Control sliders and swatches, for one light or several summarized as one. */
export function Controls({ target, onChange }) {
  const { features, kelvin, look, dimming, online } = target;
  return (
    <div className="controls">
      {features.dimming && (
        <ControlRow icon="sun" label="Brightness" text={`${dimming}%`}>
          <Slider value={dimming} label="Brightness" disabled={!online} onChange={(value) => onChange({ dimming: value })} />
        </ControlRow>
      )}
      {features.temp && (
        <ControlRow icon="thermometer" label="Color Temperature" text={look.temp ? `${look.temp}K` : lookName(look)}>
          <WhiteSlider look={look} kelvin={kelvin} disabled={!online} onChange={(temp) => onChange({ temp })} />
        </ControlRow>
      )}
      {features.color && <Swatches look={look} disabled={!online} onChange={onChange} />}
    </div>
  );
}
