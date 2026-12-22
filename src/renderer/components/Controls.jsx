import { SWATCHES, isSameColor, lookName } from '../looks.js';
import { ColorPicker } from './ColorPicker.jsx';
import { Icon } from './Icon.jsx';

const WHITE_TRACK = 'linear-gradient(90deg, #ff7a1f, #ffb46a 35%, #e9e4e0 60%, #5b9dff)';

export function Slider({ value, min = 10, max = 100, step = 1, track, disabled, label, onChange }) {
  return (
    <input
      type="range"
      className={track ? 'range range-track' : 'range'}
      style={{ '--fill': (value - min) / (max - min), '--track': track }}
      aria-label={label}
      {...{ min, max, step, value, disabled }}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  );
}

/** A brightness slider with its value, for lights summarized as one. Moving it turns them on. */
export function BrightnessSlider({ target, name, onChange }) {
  const { online, on, dimming, features } = target;
  return (
    <>
      <Slider value={on ? dimming : 10} label={`${name} brightness`} disabled={!online || !features.dimming} onChange={(value) => onChange({ dimming: value })} />
      <output>{!online ? '–' : on ? `${dimming}%` : 'Off'}</output>
    </>
  );
}

function WhiteSlider({ look, kelvin, ...props }) {
  const [min, max] = kelvin;
  const value = Math.min(max, Math.max(min, look.temp ?? 2700));
  return <Slider {...{ value, min, max }} step={50} track={WHITE_TRACK} label="Warmth" {...props} />;
}

function Swatches({ look, disabled, onChange }) {
  const isActive = ({ change }) => (change.rgb ? isSameColor(change.rgb, look.rgb) : !look.rgb && !look.sceneId && change.temp === look.temp);
  return (
    <div className="swatches">
      {SWATCHES.map((swatch) => (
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
      <ColorPicker look={look} pressed={Boolean(look.rgb) && !SWATCHES.some(isActive)} disabled={disabled} onChange={onChange} />
    </div>
  );
}

function ControlRow({ icon, label, text, children }) {
  return (
    <div className="control">
      <div className="control-text">
        <Icon name={icon} size={19} />
        <span>{label}</span>
        <output>{text}</output>
      </div>
      {children}
    </div>
  );
}

/** Brightness, warmth and color, for one light or several summarized as one. */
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
        <ControlRow icon="thermometer" label="Warmth" text={lookName(look)}>
          <WhiteSlider look={look} kelvin={kelvin} disabled={!online} onChange={(temp) => onChange({ temp })} />
        </ControlRow>
      )}
      {features.color && <Swatches look={look} disabled={!online} onChange={onChange} />}
    </div>
  );
}
