import { useState } from 'react';
import { AddByIp } from '../components/AddByIp.jsx';
import { Toggle } from '../components/Controls.jsx';
import { describeLight, lightColor } from '../color.js';

function DeviceRow({ light, onRename, onForget, onChange }) {
  const [name, setName] = useState(light.name);
  const save = () => {
    if (name.trim() && name.trim() !== light.name) onRename(name);
    else setName(light.name);
  };
  return (
    <li className="device">
      <span className="light-dot" style={{ '--color': light.online && light.state.on ? lightColor(light.state) : '#3a4156' }} />
      <div className="device-name">
        <input value={name} maxLength={40} aria-label="Light name" onChange={(event) => setName(event.target.value)} onBlur={save} onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()} />
        <small>{describeLight(light)}</small>
      </div>
      <dl>
        <div><dt>IP address</dt><dd>{light.ip}</dd></div>
        <div><dt>Model</dt><dd>{light.model ?? 'Unknown'}</dd></div>
        <div><dt>Firmware</dt><dd>{light.firmware ?? 'Unknown'}</dd></div>
      </dl>
      <Toggle checked={light.online && light.state.on} disabled={!light.online} label={`Turn ${light.name} on or off`} onChange={(on) => onChange({ on })} />
      <button type="button" className="button button-quiet" onClick={onForget}>Forget</button>
    </li>
  );
}

export function Devices({ lights, scanning, onDiscover, onAdd, onRename, onForget, onChange }) {
  return (
    <>
      <header className="page-header">
        <div>
          <h1>Devices</h1>
          <p>WiZ lights on your home network.</p>
        </div>
        <button type="button" className="button button-primary" disabled={scanning} onClick={onDiscover}>
          {scanning ? 'Searching…' : 'Find lights'}
        </button>
      </header>
      <ul className="device-list">
        {lights.map((light) => (
          <DeviceRow key={light.id} light={light} onRename={(name) => onRename(light.id, name)} onForget={() => onForget(light.id)} onChange={(change) => onChange(light.id, change)} />
        ))}
      </ul>
      <AddByIp onAdd={onAdd} />
    </>
  );
}
