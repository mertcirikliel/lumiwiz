import { useState } from 'react';
import { AddLight } from './components/AddLight.jsx';
import { Button } from './components/basics.jsx';
import { GlowBulb, Icon } from './components/Icon.jsx';
import { DialogProvider, useDialogs } from './dialogs.jsx';
import { photo } from './photos.js';
import { HomeProvider, useHome, useHomeState } from './useHome.js';
import { Agents } from './views/Agents.jsx';
import { Automations } from './views/Automations.jsx';
import { Devices } from './views/Devices.jsx';
import { Home } from './views/Home.jsx';
import { QuickControl } from './views/QuickControl.jsx';
import { RoomDetail } from './views/RoomDetail.jsx';
import { Rooms } from './views/Rooms.jsx';
import { Scenes } from './views/Scenes.jsx';
import { Settings } from './views/Settings.jsx';

const PAGES = {
  home: { name: 'Home', icon: 'home', view: Home },
  rooms: { name: 'Rooms', icon: 'grid', view: Rooms },
  devices: { name: 'Devices', icon: 'bulb', view: Devices },
  scenes: { name: 'Scenes', icon: 'sparkle', view: Scenes },
  automation: { name: 'Automation', icon: 'clock', view: Automations },
  quick: { name: 'Quick Control', icon: 'bolt', view: QuickControl },
  agents: { name: 'AI Agents', icon: 'robot', view: Agents },
  settings: { name: 'Settings', icon: 'gear', view: Settings },
};

export function App() {
  const home = useHomeState();
  if (!home) return null;
  return (
    <HomeProvider value={home}>
      <DialogProvider>
        <Shell />
      </DialogProvider>
    </HomeProvider>
  );
}

function Shell() {
  const { lights, rooms, error, setError } = useHome();
  const { leave } = useDialogs();
  // A place is a page plus the item open on it, such as a room or a scene.
  const [place, setPlace] = useState({ page: 'home', id: null });
  const go = (page, id = null) =>
    leave(() => {
      setPlace({ page, id });
      setError(null);
    });
  const online = lights.some((light) => light.online);
  const room = place.page === 'rooms' && rooms.find(({ id }) => id === place.id);
  const View = PAGES[place.page].view;

  return (
    <div className="app">
      <div className="drag-area" />
      <nav className="sidebar" style={{ '--photo': `url(${photo('sidebar')})` }}>
        <div className="brand">
          <GlowBulb size={30} />
          <div>
            <strong>lumiwiz</strong>
            <span>Brighter Days Smarter Living</span>
          </div>
        </div>
        {Object.entries(PAGES).map(([id, { name, icon }]) => (
          <button key={id} type="button" className="nav-item" aria-current={place.page === id ? 'page' : undefined} onClick={() => go(id)}>
            <Icon name={icon} size={24} />
            {name}
          </button>
        ))}
        <p className="motto">
          A brighter home
          <br />
          for a calmer you. ✨
        </p>
        <div className="connection">
          <span className="connection-logo">WiZ</span>
          <div>
            <span className={online ? 'dot dot-green' : 'dot dot-grey'}>{online ? 'Connected' : 'Not connected'}</span>
            <span>Smarter Together</span>
          </div>
        </div>
      </nav>

      <main key={`${place.page}/${room ? room.id : ''}`}>
        {error && (
          <div className="error" role="alert">
            {error}
            <button type="button" aria-label="Dismiss" onClick={() => setError(null)}>
              <Icon name="close" size={16} />
            </button>
          </div>
        )}
        {lights.length === 0 && !['agents', 'settings'].includes(place.page) ? <Welcome go={go} /> : room ? <RoomDetail room={room} go={go} /> : <View go={go} selectedId={place.id} />}
      </main>

      <footer>
        <span>lumiwiz v{__APP_VERSION__}</span>
        <span>Control</span>
        <span>Create</span>
        <span>Live Brighter</span>
        <span className={online ? 'footer-status dot dot-green' : 'footer-status dot dot-grey'}>{online ? 'Connected to WiZ' : 'No lights online'}</span>
        <Icon name="wifi" size={16} />
        <em>Good Lights Better Living</em>
      </footer>
    </div>
  );
}

function Welcome({ go }) {
  const { hasRemovedLights } = useHome();
  const [adding, setAdding] = useState(false);
  return (
    <div className="welcome">
      <GlowBulb size={56} />
      <h1>{hasRemovedLights ? 'No lights here' : 'Looking for your light…'}</h1>
      <p>{hasRemovedLights && 'You removed your light. To bring it back, add it and search the network. '}Your computer and light must be on the same home network. In the WiZ app, turn on local communication and all controls under Settings &gt; Security.</p>
      <Button variant="primary" onClick={() => setAdding(true)}>
        Add a light yourself
      </Button>
      <Button icon="robot" onClick={() => go('agents')}>
        Set up with your AI agent
      </Button>
      {adding && <AddLight onClose={() => setAdding(false)} />}
    </div>
  );
}
