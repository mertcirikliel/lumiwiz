import { useState } from 'react';
import { KINDS } from '../../shared/kinds.js';
import { useRemovals } from '../dialogs.jsx';
import { lookColor, lookName, signal, summarize } from '../looks.js';
import { useNavigation } from '../navigation.js';
import { formatDate, formatTime } from '../times.js';
import { useHome } from '../useHome.js';
import { Button, Field, Select, Toggle, useModal } from './basics.jsx';
import { BrightnessSlider, Controls } from './Controls.jsx';
import { Icon } from './Icon.jsx';

const OFF = '#4a5160';
const roomName = (light, rooms) => rooms.find(({ id }) => id === light.roomId)?.name ?? 'No room';

/** The light's icon, tinted with its color while it is on. */
function LightIcon({ light, target }) {
  return (
    <span className="tile" data-on={target.on} style={{ '--tint': lookColor(light.state) }}>
      <Icon name={light.kind} size={22} />
    </span>
  );
}

/** One light with its main controls. A click on it opens the rest. */
export function LightRow({ light, showRoom = false, selected, onSelect }) {
  const { rooms, change } = useHome();
  const { openLight } = useNavigation();
  const { name, kind, state } = light;
  const target = summarize([light]);
  const facts = [showRoom && roomName(light, rooms), target.online ? KINDS[kind] : 'Offline'].filter(Boolean);
  return (
    <div className="light-row">
      {onSelect && <input type="checkbox" aria-label={`Select ${name}`} checked={selected} onChange={(event) => onSelect(event.target.checked)} />}
      <button type="button" className="light-name" title="Color and details" onClick={() => openLight(light.id)}>
        <LightIcon light={light} target={target} />
        <span>
          <strong>{name}</strong>
          <small className={target.online ? undefined : 'bad'}>{facts.join(' · ')}</small>
        </span>
        <i className="color-dot" style={{ '--color': target.on ? lookColor(state) : OFF }} title={target.on ? lookName(state) : 'Off'} />
      </button>
      <BrightnessSlider target={target} name={name} onChange={(patch) => change(target, patch)} />
      <Toggle checked={target.on} disabled={!target.online} label={name} onChange={(on) => change(target, { on })} />
    </div>
  );
}

function describeActivity({ type, value }) {
  if (type === 'off') return 'Turned off';
  if (type === 'on') return 'Turned on';
  if (type === 'dimming') return `Brightness set to ${value}%`;
  if (type === 'temp') return `White set to ${value}K`;
  if (type === 'sceneId') return `Effect set to ${lookName({ sceneId: value })}`;
  return 'Color changed';
}

/** Everything about one light: color, name, room, type and technical details. */
export function LightDetails({ light, onClose }) {
  const { rooms, call, change } = useHome();
  const { removeLight } = useRemovals();
  const modal = useModal();
  const [name, setName] = useState(light.name);
  const { id } = light;
  const target = summarize([light]);
  const saveName = () => (name.trim() && name.trim() !== light.name ? call('updateLight', id, { name }) : setName(light.name));

  return (
    <dialog
      ref={modal}
      className="modal light-details"
      aria-label={light.name}
      onClose={() => {
        saveName();
        onClose();
      }}
    >
      <header>
        <LightIcon light={light} target={target} />
        <div>
          <h2>{light.name}</h2>
          <small className={target.online ? undefined : 'bad'}>{target.online ? `${roomName(light, rooms)} · ${KINDS[light.kind]}` : 'Offline. Check its power.'}</small>
        </div>
        <Toggle checked={target.on} disabled={!target.online} label={light.name} onChange={(on) => change(target, { on })} />
        <button type="button" className="square" aria-label="Close" onClick={() => modal.current.close()}>
          <Icon name="close" size={18} />
        </button>
      </header>
      <Controls target={target} onChange={(patch) => change(target, patch)} />
      <div className="light-fields">
        <Field label="Name">
          <input value={name} maxLength={40} onChange={(event) => setName(event.target.value)} onBlur={saveName} onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()} />
        </Field>
        <Field label="Room">
          <Select label="Room" value={light.roomId ?? ''} onChange={(roomId) => call('updateLight', id, { roomId: roomId || null })} options={[{ value: '', name: 'No room' }, ...rooms.map((room) => ({ value: room.id, name: room.name }))]} />
        </Field>
        <Field label="Type">
          <Select label="Type" value={light.kind} onChange={(kind) => call('updateLight', id, { kind })} options={Object.entries(KINDS).map(([value, label]) => ({ value, name: label }))} />
        </Field>
      </div>
      <details>
        <summary>Device info and recent activity</summary>
        <dl>
          <dt>Model</dt><dd>{light.model ?? 'Unknown'}</dd>
          <dt>Firmware</dt><dd>{light.firmware ?? 'Unknown'}</dd>
          <dt>IP address</dt><dd>{light.ip}</dd>
          <dt>MAC address</dt><dd>{id.toUpperCase().match(/.{1,2}/g).join(':')}</dd>
          <dt>Wi-Fi signal</dt><dd>{signal(light.rssi)}</dd>
          <dt>Last seen</dt><dd>{light.lastSeen ? `${formatDate(light.lastSeen)}, ${formatTime(light.lastSeen)}` : 'Not yet'}</dd>
        </dl>
        <ul className="activity">
          {light.activity.map((entry) => (
            <li key={entry.time}>
              {describeActivity(entry)} <time>{formatTime(entry.time)}</time>
            </li>
          ))}
        </ul>
      </details>
      <footer>
        <Button disabled={!target.online} onClick={() => call('identify', id)}>
          Blink to find it
        </Button>
        <Button variant="danger" onClick={() => removeLight(light)}>
          Remove light
        </Button>
      </footer>
    </dialog>
  );
}
