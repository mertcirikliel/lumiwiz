import { useMemo, useState } from 'react';
import { AddLight } from './components/AddLight.jsx';
import { Button } from './components/basics.jsx';
import { GlowBulb, Icon } from './components/Icon.jsx';
import { LightDetails } from './components/lights.jsx';
import { DialogProvider, useDialogs } from './dialogs.jsx';
import { plural } from './looks.js';
import { NavigationContext, useNavigation } from './navigation.js';
import { HomeProvider, useHome, useHomeState } from './useHome.js';
import { Automations } from './views/Automations.jsx';
import { Home } from './views/Home.jsx';
import { Rooms } from './views/Rooms.jsx';
import { Scenes } from './views/Scenes.jsx';
import { Settings } from './views/Settings.jsx';

// Each view gets the id of what is open in it, such as a room or a scene, or null.
const VIEWS = { home: Home, rooms: Rooms, scenes: Scenes, automations: Automations, settings: Settings };
const PAGES = [
  { page: 'home', name: 'Home', icon: 'home' },
  { page: 'rooms', name: 'Rooms', icon: 'grid' },
  { page: 'scenes', name: 'Scenes', icon: 'sparkle' },
  { page: 'automations', name: 'Automations', icon: 'clock' },
];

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
  const { lights, error, setError } = useHome();
  const { leave } = useDialogs();
  const [place, setPlace] = useState({ page: 'home', id: null });
  const [lightId, setLightId] = useState(null);
  const navigation = useMemo(
    () => ({
      go: (page, id = null, options) =>
        leave(() => {
          setPlace({ page, id });
          setLightId(null);
          setError(null);
        }, options),
      openLight: setLightId,
    }),
    [leave, setError],
  );
  const light = lights.find(({ id }) => id === lightId);
  const View = VIEWS[place.page];

  return (
    <NavigationContext.Provider value={navigation}>
      <div className="app">
        <div className="drag-area" />
        <Sidebar page={place.page} />
        <main key={`${place.page}/${place.id}`}>
          {error && (
            <div className="error" role="alert">
              {error}
              <button type="button" aria-label="Dismiss" onClick={() => setError(null)}>
                <Icon name="close" size={16} />
              </button>
            </div>
          )}
          {lights.length === 0 && place.page !== 'settings' ? <Welcome /> : <View id={place.id} />}
        </main>
      </div>
      {light && <LightDetails key={light.id} light={light} onClose={() => setLightId(null)} />}
    </NavigationContext.Provider>
  );
}

function Sidebar({ page }) {
  const { lights } = useHome();
  const { go } = useNavigation();
  const offline = lights.filter(({ online }) => !online).length;
  const status =
    lights.length === 0 || offline === lights.length ? ['Not connected', 'grey'] : offline > 0 ? [`${plural(offline, 'light')} offline`, 'red'] : ['Connected', 'green'];
  return (
    <nav className="sidebar">
      <div className="brand">
        <GlowBulb size={24} />
        <span>lumiwiz</span>
      </div>
      {PAGES.map((item) => (
        <NavItem key={item.page} {...item} current={page === item.page} onClick={() => go(item.page)} />
      ))}
      <div className="nav-end" />
      <NavItem name="AI agents" icon="robot" small onClick={() => go('settings', 'agents')} />
      <NavItem name="Settings" icon="gear" small current={page === 'settings'} onClick={() => go('settings')} />
      <p className={`status dot dot-${status[1]}`} title={status[0]}>
        <span>{status[0]}</span>
      </p>
    </nav>
  );
}

function NavItem({ name, icon, small, current, onClick }) {
  return (
    <button type="button" className={small ? 'nav-item nav-small' : 'nav-item'} aria-current={current ? 'page' : undefined} title={name} onClick={onClick}>
      <Icon name={icon} size={small ? 18 : 21} />
      <span>{name}</span>
    </button>
  );
}

function Welcome() {
  const { hasRemovedLights } = useHome();
  const { go } = useNavigation();
  const [adding, setAdding] = useState(false);
  return (
    <div className="welcome">
      <GlowBulb size={56} />
      <h1>{hasRemovedLights ? 'No lights here' : 'Looking for your light…'}</h1>
      <p>{hasRemovedLights && 'You removed your light. To bring it back, add it and search the network. '}Your computer and light must be on the same home network. In the WiZ app, turn on local communication and all controls under Settings &gt; Security.</p>
      <Button variant="primary" onClick={() => setAdding(true)}>
        Add a light yourself
      </Button>
      <Button icon="robot" onClick={() => go('settings', 'agents')}>
        Set up with your AI agent
      </Button>
      {adding && <AddLight onClose={() => setAdding(false)} />}
    </div>
  );
}
