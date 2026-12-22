import { useState } from 'react';
import { Button, StatCard, Toggle } from '../components/basics.jsx';
import { BrightnessSlider, Controls } from '../components/Controls.jsx';
import { Icon } from '../components/Icon.jsx';
import { LightRow } from '../components/lights.jsx';
import { PageHeader, SearchField, matches } from '../components/PageHeader.jsx';
import { Photo } from '../components/Photo.jsx';
import { RoomCard, RoomEditor, describeRoom, lightsInRoom, sortRooms } from '../components/rooms.jsx';
import { ApplyButton, SceneTile, featured } from '../components/scenes.jsx';
import { KINDS } from '../../shared/kinds.js';
import { describeLook, isSceneActive, plural, sceneLights, summarize } from '../looks.js';
import { useNavigation } from '../navigation.js';
import { DAY_NAMES, findTrouble, formatTime } from '../times.js';
import { useHome } from '../useHome.js';

function greeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good morning!';
  if (hour >= 12 && hour < 18) return 'Good afternoon!';
  return 'Good evening!';
}

export function Home() {
  const { lights, rooms, scenes, agentsAllowed, agentCardHidden, call, change } = useHome();
  const { go } = useNavigation();
  const [search, setSearch] = useState('');
  const [addingRoom, setAddingRoom] = useState(false);

  const all = summarize(lights);
  const allName = lights.length === 1 ? lights[0].name : 'All lights';
  const active = scenes.find((scene) => isSceneActive(scene, sceneLights(scene, lights)));

  return (
    <>
      <PageHeader title={greeting()}>
        <SearchField value={search} onChange={setSearch} label="Find a light, room or scene">
          {search.trim() && <SearchResults search={search} />}
        </SearchField>
      </PageHeader>
      <Stats all={all} active={active} />

      <div className="home-main">
        <section className="hero">
          <Photo name="hero-home" />
          <button type="button" className="text-link" onClick={() => go('scenes')}>
            All scenes
          </button>
          <Mood all={all} active={active} />
          <div className="hero-scenes">
            {featured(scenes, 4).map((scene) => (
              <SceneTile key={scene.id} scene={scene} lights={sceneLights(scene, lights)} />
            ))}
          </div>
        </section>
        <section className="panel">
          <div className="row">
            <h2>{allName}</h2>
            <Toggle checked={all.on} disabled={!all.online} label={allName} onChange={(on) => change(all, { on })} />
          </div>
          <Controls target={all} onChange={(patch) => change(all, patch)} />
        </section>
      </div>

      {!agentsAllowed && !agentCardHidden && (
        <section className="agent-card">
          <span className="tile">
            <Icon name="robot" size={22} />
          </span>
          <div>
            <strong>Control your lights by asking an AI</strong>
            <small>Connect ChatGPT, Claude or another agent, then say things like “make my room cozy”.</small>
          </div>
          <Button variant="primary" onClick={() => go('settings', 'agents')}>
            Connect an agent
          </Button>
          <button type="button" className="square" aria-label="Hide this" title="Hide this" onClick={() => call('hideAgentCard')}>
            <Icon name="close" size={18} />
          </button>
        </section>
      )}

      <div className="section-header">
        <h2>Rooms</h2>
        <button type="button" className="text-link" onClick={() => go('rooms')}>
          {rooms.length > 1 ? `All ${rooms.length} rooms` : 'Open rooms'}
        </button>
      </div>
      <div className="room-cards home-rooms">
        {sortRooms(rooms).map((room) => (
          <RoomCard key={room.id} room={room} />
        ))}
        {rooms.length < 3 && (
          <button type="button" className="add-tile" onClick={() => setAddingRoom(true)}>
            <Icon name="plus" size={22} />
            Add a room
          </button>
        )}
      </div>
      {addingRoom && <RoomEditor onClose={() => setAddingRoom(false)} />}
    </>
  );
}

function Stats({ all, active }) {
  const { lights, rooms, automations } = useHome();
  const offline = lights.filter(({ online }) => !online);
  const activeRooms = rooms.filter((room) => summarize(lightsInRoom(lights, room)).on).length;
  const troubled = automations.find(findTrouble);
  const [next] = automations.filter(({ nextRun }) => nextRun).sort((a, b) => a.nextRun - b.nextRun);
  return (
    <div className="stats">
      <StatCard
        icon="bulb"
        value={lights.length === 1 ? (all.on ? '1 light on' : '1 light, off') : `${all.onCount} of ${lights.length} lights on`}
        note={offline.length === 0 ? 'All online' : offline.length === 1 ? `${offline[0].name} offline` : `${offline.length} offline`}
        tone={offline.length ? 'bad' : 'good'}
      />
      <StatCard icon="home" value={plural(activeRooms, 'active room')} note={`of ${plural(rooms.length, 'room')}`} />
      <StatCard icon="sparkle" value={active ? active.name : 'No scene'} note={active ? 'Active scene' : all.on ? 'Lights set by hand' : 'Lights are off'} />
      {troubled ? (
        <StatCard icon="clock" value={troubled.name} note={findTrouble(troubled)} tone="bad" />
      ) : (
        <StatCard icon="clock" value={next ? next.name : 'No automation'} note={next ? `Next, ${describeNext(next.nextRun)}` : 'Nothing is scheduled'} />
      )}
    </div>
  );
}

function describeNext(time) {
  const date = new Date(time);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const clock = formatTime(date);
  if (date.toDateString() === new Date().toDateString()) return `at ${clock}`;
  return date.toDateString() === tomorrow.toDateString() ? `tomorrow at ${clock}` : `${DAY_NAMES[date.getDay()]} at ${clock}`;
}

function Mood({ all, active }) {
  const { lights } = useHome();
  const { go } = useNavigation();
  const labels = new Set(lights.filter(({ online, state }) => online && state.on).map(({ state }) => describeLook(state)));
  const [title, text] = !all.online
    ? ['Lights offline', offlineAdvice(lights)]
    : !all.on
      ? ['Lights off', 'Resting until you need them.']
      : active
        ? [active.name, describeLook(active.look)]
        : ['Your own mix', labels.size > 1 ? 'Different looks around the home.' : [...labels][0]];
  return (
    <div className="hero-text">
      <span className="eyebrow">Scenes &amp; current mood</span>
      <h2>{title}</h2>
      <p>{text}</p>
      {all.on && active && (
        <Button icon="pencil" onClick={() => go('scenes', active.id)}>
          Edit scene
        </Button>
      )}
    </div>
  );
}

/** Lights, rooms and scenes that match, each with its main control. */
function SearchResults({ search }) {
  const { lights, rooms, scenes, call, change } = useHome();
  const { go } = useNavigation();
  const roomOf = ({ roomId }) => rooms.find(({ id }) => id === roomId)?.name;
  const foundLights = lights.filter((light) => matches(search, light.name, KINDS[light.kind], roomOf(light)));
  const foundRooms = rooms.filter(({ name }) => matches(search, name));
  const foundScenes = scenes.filter(({ name }) => matches(search, name));
  return (
    <div className="search-results">
      {foundRooms.map((room) => {
        const target = summarize(lightsInRoom(lights, room));
        return (
          <div key={room.id} className="light-row">
            <button type="button" className="light-name" onClick={() => go('rooms', room.id)}>
              <span className="tile">
                <Icon name="home" size={22} />
              </span>
              <span>
                <strong>{room.name}</strong>
                <small>{describeRoom(target)}</small>
              </span>
            </button>
            <BrightnessSlider target={target} name={room.name} onChange={(patch) => change(target, patch)} />
            <Toggle checked={target.on} disabled={!target.online} label={room.name} onChange={(on) => change(target, { on })} />
          </div>
        );
      })}
      {foundLights.map((light) => (
        <LightRow key={light.id} light={light} showRoom />
      ))}
      {foundScenes.map((scene) => (
        <div key={scene.id} className="light-row">
          <span className="light-name">
            <span className="tile">
              <Icon name="sparkle" size={22} />
            </span>
            <span>
              <strong>{scene.name}</strong>
              <small>{describeLook(scene.look)}</small>
            </span>
          </span>
          <ApplyButton name={scene.name} active={isSceneActive(scene, sceneLights(scene, lights))} disabled={!lights.some(({ online }) => online)} onClick={() => call('applyScene', scene.id)} />
        </div>
      ))}
      {foundLights.length + foundRooms.length + foundScenes.length === 0 && <p className="hint">Nothing found.</p>}
    </div>
  );
}

/** macOS reports a blocked app and an unreachable light with the same error, so this only suggests the cause. */
function offlineAdvice(lights) {
  const mayBeBlocked = navigator.platform.startsWith('Mac') && lights.some(({ problem }) => problem === 'EHOSTUNREACH');
  if (mayBeBlocked) return 'macOS may be blocking Lumiwiz. Check System Settings > Privacy & Security > Local Network.';
  return 'Check their power and your network.';
}
