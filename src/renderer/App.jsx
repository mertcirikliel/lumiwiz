import { useEffect, useLayoutEffect, useState } from 'react';
import { AddLight } from './components/AddLight.jsx';
import { Button } from './components/basics.jsx';
import { GlowBulb, Icon } from './components/Icon.jsx';
import { photo } from './photos.js';
import { formatDate, formatTime } from './times.js';
import { HomeProvider, useHomeState } from './useHome.js';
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
  settings: { name: 'Settings', icon: 'gear', view: Settings },
};

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setTimeout(() => setNow(new Date()), 60_000 - (Date.now() % 60_000));
    return () => clearTimeout(timer);
  }, [now]);
  return (
    <time>
      {formatDate(now)}
      <br />
      {formatTime(now)}
    </time>
  );
}

// The layout is designed for this width and scales with the window, so its proportions stay the same.
const DESIGN_WIDTH = 1360;

function useScale() {
  useLayoutEffect(() => {
    const scale = () => {
      document.getElementById('root').style.zoom = Math.min(1.25, window.innerWidth / DESIGN_WIDTH);
    };
    scale();
    window.addEventListener('resize', scale);
    return () => window.removeEventListener('resize', scale);
  }, []);
}

export function App() {
  useScale();
  const home = useHomeState();
  // A place is a page plus the item open on it, such as a room or a scene.
  const [place, setPlace] = useState({ page: 'home', id: null });
  if (!home) return null;

  const { lights, rooms, error, setError } = home;
  const go = (page, id = null) => {
    setPlace({ page, id });
    setError(null);
  };
  const online = lights.some((light) => light.online);
  const room = place.page === 'rooms' && rooms.find(({ id }) => id === place.id);
  const View = PAGES[place.page].view;

  return (
    <HomeProvider value={home}>
      <div className="app">
        <div className="title-bar">
          <Clock />
        </div>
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
          {lights.length === 0 && place.page !== 'settings' ? <Welcome /> : room ? <RoomDetail room={room} go={go} /> : <View go={go} selectedId={place.id} />}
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
    </HomeProvider>
  );
}

function Welcome() {
  const [adding, setAdding] = useState(false);
  return (
    <div className="welcome">
      <GlowBulb size={56} />
      <h1>Looking for your light…</h1>
      <p>Your computer and light must be on the same home network. In the WiZ app, turn on local communication and all controls under Settings &gt; Security.</p>
      <Button variant="primary" onClick={() => setAdding(true)}>
        Add a light yourself
      </Button>
      {adding && <AddLight onClose={() => setAdding(false)} />}
    </div>
  );
}
