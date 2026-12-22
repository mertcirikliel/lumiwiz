import { useState } from 'react';
import { AddLight } from '../components/AddLight.jsx';
import { Button, Filters, Menu, Select, StatCard, Toggle } from '../components/basics.jsx';
import { Slider, Swatches, WhiteSlider } from '../components/Controls.jsx';
import { GlowBulb, Icon, SignalBars } from '../components/Icon.jsx';
import { PageHeader, matches } from '../components/PageHeader.jsx';
import { useRemovals } from '../dialogs.jsx';
import { lookColor, lookName, signal } from '../looks.js';
import { describeTrigger, formatDate, formatTime } from '../times.js';
import { useHome } from '../useHome.js';

const KINDS = { bulb: 'Bulb', lamp: 'Lamp', strip: 'Light Strip' };
const COLUMNS = [
  { id: 'name', name: 'Device name', value: ({ light }) => light.name },
  { id: 'room', name: 'Room', value: ({ roomName }) => roomName },
  { id: 'kind', name: 'Type', value: ({ light }) => KINDS[light.kind] },
  { id: 'status', name: 'Status', value: ({ light }) => (light.online ? 'Online' : 'Offline') },
  { id: 'dimming', name: 'Brightness', value: ({ light }) => (light.state.on ? (light.state.dimming ?? 0) : 0) },
];

export function Devices({ go, selectedId }) {
  const { lights, rooms, automations, call } = useHome();
  const { removeLight } = useRemovals();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState({ id: 'name', descending: false });
  const [currentId, setCurrentId] = useState(selectedId);
  const [checked, setChecked] = useState([]);
  const [adding, setAdding] = useState(false);

  const online = lights.filter((light) => light.online);
  const filters = {
    all: () => true,
    bulb: ({ kind }) => kind === 'bulb',
    lamp: ({ kind }) => kind === 'lamp',
    strip: ({ kind }) => kind === 'strip',
    offline: (light) => !light.online,
    unassigned: ({ roomId }) => !roomId,
  };
  const count = (id) => lights.filter(filters[id]).length;
  const { value } = COLUMNS.find(({ id }) => id === sort.id);
  const rows = lights
    .filter(filters[filter])
    .map((light) => ({ light, roomName: rooms.find(({ id }) => id === light.roomId)?.name ?? 'Unassigned' }))
    .filter(({ light, roomName }) => matches(search, light.name, roomName, light.model))
    .sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      return (typeof x === 'number' ? x - y : x.localeCompare(y)) * (sort.descending ? -1 : 1);
    });
  const current = lights.find(({ id }) => id === currentId) ?? rows[0]?.light;
  const selected = checked.filter((id) => rows.some(({ light }) => light.id === id));
  const toggleChecked = (id, on) => setChecked(on ? [...checked, id] : checked.filter((other) => other !== id));

  return (
    <>
      <PageHeader title="Devices" subtitle="Manage all your WiZ lights in one place." placeholder="Search devices or rooms..." search={search} onSearch={setSearch} onOpenSettings={() => go('settings')} />
      <div className="stats stats-5">
        <StatCard icon="bulb" tone="warm" value={lights.length} label="Total devices" note="On your network" />
        <StatCard icon="wifi" tone="green" value={online.length} label="Online" note={`${Math.round((online.length / lights.length) * 100)}% of devices`} />
        <StatCard icon="power" tone="red" value={count('offline')} label="Offline" note={count('offline') ? 'Need attention' : 'Nothing to fix'} dot={count('offline') ? 'red' : undefined} />
        <StatCard icon="link" value={count('unassigned')} label="Unassigned" note={count('unassigned') ? 'Assign to a room' : 'All have a room'} />
        <StatCard icon="clock" tone="purple" value={automations.filter(({ enabled }) => enabled).length} label="Automations" note="Turned on" />
      </div>
      <div className="toolbar">
        <Filters
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'all', name: `All devices (${lights.length})`, icon: 'sun' },
            { id: 'bulb', name: `Bulbs (${count('bulb')})`, icon: 'bulb' },
            { id: 'lamp', name: `Lamps (${count('lamp')})`, icon: 'lamp' },
            { id: 'strip', name: `Light Strips (${count('strip')})`, icon: 'strip' },
            { id: 'offline', name: `Offline (${count('offline')})`, icon: 'power' },
            { id: 'unassigned', name: `Unassigned (${count('unassigned')})`, icon: 'link' },
          ]}
        />
        <Button icon="plus" variant="primary" onClick={() => setAdding(true)}>
          Add new device
        </Button>
      </div>
      <div className="split split-devices">
        <div className="table-wrap panel">
          {selected.length > 0 && (
            <div className="bulk">
              {selected.length} selected
              <Button onClick={() => call('setLights', selected, { on: true })}>Turn on</Button>
              <Button onClick={() => call('setLights', selected, { on: false })}>Turn off</Button>
              <Menu className="button" label="Move to room" trigger="Move to room" items={rooms.map(({ id, name }) => ({ name, onSelect: () => selected.forEach((lightId) => call('updateLight', lightId, { roomId: id })) }))} />
            </div>
          )}
          <table>
            <thead>
              <tr>
                <th>
                  <input type="checkbox" aria-label="Select all" checked={rows.length > 0 && selected.length === rows.length} onChange={(event) => setChecked(event.target.checked ? rows.map(({ light }) => light.id) : [])} />
                </th>
                {COLUMNS.map(({ id, name }) => (
                  <th key={id} aria-sort={sort.id === id ? (sort.descending ? 'descending' : 'ascending') : undefined}>
                    <button type="button" onClick={() => setSort({ id, descending: sort.id === id && !sort.descending })}>
                      {name} <Icon name="chevron" size={14} />
                    </button>
                  </th>
                ))}
                <th>Color</th>
                <th aria-label="Options" />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ light, roomName }) => {
                const { id, name, kind, state } = light;
                const isOn = light.online && state.on;
                return (
                  <tr key={id} aria-selected={light === current} onClick={() => setCurrentId(id)}>
                    <td>
                      <input type="checkbox" aria-label={`Select ${name}`} checked={selected.includes(id)} onChange={(event) => toggleChecked(id, event.target.checked)} />
                    </td>
                    <td>
                      <div className="device-cell">
                        <GlowBulb size={17} on={isOn} color={lookColor(state)} />
                        <button type="button" onClick={() => setCurrentId(id)}>
                          <strong>{name}</strong>
                          <small>WiZ</small>
                        </button>
                      </div>
                    </td>
                    <td>{roomName}</td>
                    <td>
                      <span className="with-icon">
                        <Icon name={kind} size={17} /> {KINDS[kind]}
                      </span>
                    </td>
                    <td>
                      <span className={light.online ? 'dot dot-green' : 'dot dot-red'}>{light.online ? 'Online' : 'Offline'}</span>
                    </td>
                    <td>
                      <div className="brightness-cell">
                        <span>{isOn ? (state.dimming ?? 100) : 0}%</span>
                        <Slider value={isOn ? (state.dimming ?? 100) : 10} label={`${name} brightness`} disabled={!light.online || !light.features.dimming} onChange={(dimming) => call('setLights', [id], { dimming })} />
                      </div>
                    </td>
                    <td>
                      <i className="color-dot color-dot-large" style={{ '--color': isOn ? lookColor(state) : '#5b6072' }} title={lookName(state)} />
                    </td>
                    <td>
                      <Menu label={`Options for ${name}`} trigger={<Icon name="more" size={18} />} items={deviceActions(light, call, removeLight)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length === 0 && <p className="hint">No devices to show.</p>}
        </div>
        {current && <DevicePanel key={current.id} light={current} go={go} />}
      </div>
      {adding && <AddLight onClose={() => setAdding(false)} />}
    </>
  );
}

const deviceActions = (light, call, removeLight) => {
  const { id, online, state } = light;
  return [
    { name: state.on ? 'Turn off' : 'Turn on', icon: 'power', disabled: !online, onSelect: () => call('setLights', [id], { on: !state.on }) },
    { name: 'Identify', icon: 'sun', disabled: !online, onSelect: () => call('identify', id) },
    { name: 'Remove device', icon: 'trash', danger: true, onSelect: () => removeLight(light) },
  ];
};

function describeActivity({ type, value }) {
  if (type === 'off') return 'Turned off';
  if (type === 'on') return 'Turned on';
  if (type === 'dimming') return `Brightness set to ${value}%`;
  if (type === 'temp') return `White set to ${value}K`;
  if (type === 'sceneId') return `Scene set to ${lookName({ sceneId: value })}`;
  return 'Color changed';
}

function DevicePanel({ light, go }) {
  const { rooms, automations, call } = useHome();
  const { removeLight } = useRemovals();
  const [tab, setTab] = useState('Details');
  const [name, setName] = useState(light.name);
  const { id, online, state, features } = light;
  const isOn = online && state.on;
  const strength = signal(light.rssi);
  const related = automations.filter(({ actions }) => actions.some(({ roomId }) => roomId === null || roomId === light.roomId));
  const saveName = () => (name.trim() && name.trim() !== light.name ? call('updateLight', id, { name }) : setName(light.name));

  return (
    <aside className="panel device-panel" style={{ '--color': isOn ? lookColor(state) : 'transparent' }}>
      <div className="device-title">
        <GlowBulb size={46} on={isOn} color={lookColor(state)} />
        <div>
          <h2>{light.name}</h2>
          <p>WiZ {features.color ? 'White and Color' : features.temp ? 'Tunable White' : 'Dimmable'}</p>
          <span className={online ? 'dot dot-green' : 'dot dot-red'}>{online ? 'Online' : 'Offline'}</span>
        </div>
        <Menu label="Device options" trigger={<Icon name="more" size={20} />} items={deviceActions(light, call, removeLight)} />
      </div>
      <div className="device-facts">
        <button type="button" aria-pressed={isOn} disabled={!online} onClick={() => call('setLights', [id], { on: !state.on })}>
          <i className="power-dot"><Icon name="power" size={20} /></i>
          {isOn ? 'Turn off' : 'Turn on'}
        </button>
        <div>
          <Icon name="sun" size={30} />
          <span>
            {isOn ? (state.dimming ?? 100) : 0}%<small>Brightness</small>
          </span>
        </div>
        <div>
          <i className="color-dot color-dot-large" />
          <span>
            {lookName(state)}
            <small>Color mode</small>
          </span>
        </div>
      </div>
      <div className="tabs" role="tablist">
        {['Details', 'Settings', 'Automation', 'Activity'].map((item) => (
          <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setTab(item)}>
            {item}
          </button>
        ))}
      </div>

      {tab === 'Details' && (
        <>
          <h3>Device information</h3>
          <dl>
            <dt>Brand</dt><dd>WiZ</dd>
            <dt>Model</dt><dd>{light.model ?? 'Unknown'}</dd>
            <dt>MAC address</dt><dd>{id.toUpperCase().match(/.{1,2}/g).join(':')}</dd>
            <dt>IP address</dt><dd>{light.ip}</dd>
            <dt>Firmware version</dt><dd>{light.firmware ?? 'Unknown'}</dd>
            <dt>Last seen</dt><dd>{light.lastSeen ? `${formatDate(light.lastSeen)}, ${formatTime(light.lastSeen)}` : 'Not yet'}</dd>
            <dt>Wi-Fi signal</dt><dd className="with-icon"><SignalBars bars={strength.bars} /> {strength.name}</dd>
          </dl>
          <h3>Room &amp; name</h3>
          <div className="field-row">
            <span className="input-icon">
              <input value={name} maxLength={40} aria-label="Device name" onChange={(event) => setName(event.target.value)} onBlur={saveName} onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()} />
              <Icon name="pencil" size={17} />
            </span>
            <RoomSelect light={light} rooms={rooms} call={call} />
          </div>
        </>
      )}
      {tab === 'Settings' && (
        <div className="stack">
          <h3>Type of light</h3>
          <Select label="Type of light" icon={light.kind} value={light.kind} onChange={(kind) => call('updateLight', id, { kind })} options={Object.entries(KINDS).map(([value, label]) => ({ value, name: label }))} />
          <h3>Color temperature</h3>
          <WhiteSlider look={state} kelvin={light.kelvin} disabled={!online || !features.temp} onChange={(temp) => call('setLights', [id], { temp })} />
          <h3>Color</h3>
          <Swatches look={state} disabled={!online || !features.color} onChange={(change) => call('setLights', [id], change)} />
        </div>
      )}
      {tab === 'Automation' && (
        <div className="room-automations">
          {related.map((automation) => (
            <div key={automation.id}>
              <button type="button" onClick={() => go('automation', automation.id)}>
                <strong>{automation.name}</strong>
                <small>{describeTrigger(automation)}</small>
              </button>
              <Toggle checked={automation.enabled} label={automation.name} onChange={(enabled) => call('saveAutomation', { ...automation, enabled })} />
            </div>
          ))}
          {related.length === 0 && <p className="hint">No automations use this light.</p>}
        </div>
      )}
      {tab === 'Activity' && (
        <ul className="activity">
          {light.activity.map((entry) => (
            <li key={entry.time}>
              <span>{describeActivity(entry)}</span>
              <time>{formatTime(entry.time)}</time>
            </li>
          ))}
          {light.activity.length === 0 && <li>Changes you make in Lumiwiz appear here.</li>}
        </ul>
      )}

      <div className="panel-footer">
        <Button icon="trash" variant="danger" onClick={() => removeLight(light)}>
          Remove device
        </Button>
        <Button icon="sun" disabled={!online} onClick={() => call('identify', id)}>
          Identify
        </Button>
      </div>
    </aside>
  );
}

function RoomSelect({ light, rooms, call }) {
  return (
    <Select
      label="Room"
      icon="home"
      value={light.roomId ?? ''}
      onChange={(roomId) => call('updateLight', light.id, { roomId: roomId || null })}
      options={[{ value: '', name: 'Unassigned' }, ...rooms.map(({ id, name }) => ({ value: id, name }))]}
    />
  );
}
