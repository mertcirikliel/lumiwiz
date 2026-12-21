import { useState } from 'react';
import { AddByIp } from './components/AddByIp.jsx';
import { Icon } from './components/Icon.jsx';
import { useLights } from './useLights.js';
import { Devices } from './views/Devices.jsx';
import { Home } from './views/Home.jsx';
import { Scenes } from './views/Scenes.jsx';

const PAGES = [
  { id: 'home', name: 'Home', icon: 'home' },
  { id: 'devices', name: 'Devices', icon: 'bulb' },
  { id: 'scenes', name: 'Scenes', icon: 'scenes' },
];

export function App() {
  const { lights, error, scanning, ...actions } = useLights();
  const [page, setPage] = useState('home');
  const [selectedId, setSelectedId] = useState(null);

  if (!lights) return null;
  const light = lights.find(({ id }) => id === selectedId) ?? lights[0];
  const change = (patch) => actions.set(light.id, patch);
  const onlineCount = lights.filter(({ online }) => online).length;

  return (
    <div className="app">
      <div className="drag-region" />
      <nav className="sidebar">
        <div className="brand">
          <Icon name="bulb" size={32} />
          <span>lumiwiz</span>
        </div>
        {PAGES.map(({ id, name, icon }) => (
          <button key={id} type="button" className="nav-item" aria-current={page === id ? 'page' : undefined} onClick={() => setPage(id)}>
            <Icon name={icon} />
            {name}
          </button>
        ))}
        <p className="status" data-online={onlineCount > 0}>
          {lights.length === 0 ? 'No lights yet' : `${onlineCount} of ${lights.length} online`}
        </p>
        <p className="disclaimer">Unofficial app for WiZ lights</p>
      </nav>

      <main>
        {error && (
          <div className="error" role="alert">
            {error}
            <button type="button" aria-label="Dismiss" onClick={actions.dismissError}>
              <Icon name="close" size={16} />
            </button>
          </div>
        )}
        {!light ? (
          <div className="empty">
            <Icon name="bulb" size={56} />
            <h1>Find your light</h1>
            <p>Your computer and light must be on the same home network. In the WiZ app, local communication must be on under Settings &gt; Security.</p>
            <button type="button" className="button button-primary" disabled={scanning} onClick={actions.discover}>
              {scanning ? 'Searching…' : 'Find lights'}
            </button>
            <AddByIp onAdd={actions.addByIp} />
          </div>
        ) : page === 'home' ? (
          <Home lights={lights} light={light} onSelect={setSelectedId} onChange={change} onChangeAll={actions.setAll} onShowScenes={() => setPage('scenes')} />
        ) : page === 'scenes' ? (
          <Scenes light={light} onChange={change} />
        ) : (
          <Devices lights={lights} scanning={scanning} onDiscover={actions.discover} onAdd={actions.addByIp} onRename={actions.rename} onForget={actions.forget} onChange={actions.set} />
        )}
      </main>
    </div>
  );
}
