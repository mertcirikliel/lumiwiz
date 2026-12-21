import { useId, useState } from 'react';
import { hueToRgb, rgbToHue } from '../../shared/color.js';
import { lookColor, toCss } from '../looks.js';
import { Icon } from './Icon.jsx';

const PRESETS = [
  ['Red', 0],
  ['Orange', 24],
  ['Yellow', 48],
  ['Green', 120],
  ['Cyan', 180],
  ['Blue', 230],
  ['Purple', 275],
  ['Pink', 325],
];
// Near the edge the wheel snaps to the pure color, so that is easy to hit.
const SNAP = 0.94;

/** A round button that opens Lumiwiz's color wheel. */
export function ColorPicker({ look, pressed, disabled, onChange }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="swatch swatch-custom" popoverTarget={id} aria-label="Pick any color" title="Pick any color" aria-pressed={pressed} disabled={disabled}>
        <Icon name="more" size={20} />
      </button>
      <div id={id} popover="auto" className="color-picker" role="dialog" aria-label="Color" onToggle={(event) => setOpen(event.newState === 'open')}>
        {open && <Picker look={look} onChange={onChange} />}
      </div>
    </>
  );
}

function Picker({ look, onChange }) {
  // Kept here while open, so replies from the light can't move the handle during a drag.
  const [color, setColor] = useState(() => (look.rgb ? rgbToHue(look.rgb) : null));
  const hue = color?.hue ?? 0;
  const saturation = color?.saturation ?? 0;
  const angle = (hue * Math.PI) / 180;

  const pick = (nextHue, nextSaturation) => {
    const next = { hue: (nextHue + 360) % 360, saturation: Math.min(1, Math.max(0, nextSaturation)) };
    setColor(next);
    onChange({ rgb: hueToRgb(next.hue, next.saturation) });
  };

  const pickAt = ({ currentTarget, clientX, clientY }) => {
    const { left, top, width } = currentTarget.getBoundingClientRect();
    const radius = width / 2;
    const x = clientX - left - radius;
    const y = clientY - top - radius;
    const distance = Math.hypot(x, y) / radius;
    // Red is at the top and the hue grows clockwise.
    pick((Math.atan2(x, -y) * 180) / Math.PI, distance > SNAP ? 1 : distance);
  };

  const onKeyDown = (event) => {
    const step = { ArrowRight: [5, 0], ArrowLeft: [-5, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[event.key];
    if (!step) return;
    event.preventDefault();
    pick(hue + step[0], saturation + step[1]);
  };

  return (
    <>
      <div
        className="color-wheel"
        role="slider"
        tabIndex={0}
        aria-label="Hue"
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hue)}
        aria-valuetext={`Hue ${Math.round(hue)}°, saturation ${Math.round(saturation * 100)}%`}
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          pickAt(event);
        }}
        onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && pickAt(event)}
      >
        <i
          style={{
            left: `${50 + 50 * saturation * Math.sin(angle)}%`,
            top: `${50 - 50 * saturation * Math.cos(angle)}%`,
            background: color ? toCss(hueToRgb(hue, saturation)) : lookColor(look),
          }}
        />
      </div>
      <div className="color-presets">
        {PRESETS.map(([name, presetHue]) => (
          <button
            key={name}
            type="button"
            aria-label={name}
            title={name}
            aria-pressed={saturation === 1 && Math.round(hue) === presetHue}
            style={{ background: toCss(hueToRgb(presetHue, 1)) }}
            onClick={() => pick(presetHue, 1)}
          />
        ))}
      </div>
    </>
  );
}
