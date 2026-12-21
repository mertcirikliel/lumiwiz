import { useState } from 'react';
import { Button, StatCard } from '../components/basics.jsx';
import { Controls } from '../components/Controls.jsx';
import { Icon, SignalBars } from '../components/Icon.jsx';
import { PageHeader, matches } from '../components/PageHeader.jsx';
import { RoomEditor, RoomTile, lightsInRoom } from '../components/rooms.jsx';
import { isSceneActive, plural, sceneLights, summarize } from '../looks.js';
import { photo } from '../photos.js';
import { useHome } from '../useHome.js';

// WiZ bulbs do not report their power use, so this assumes a typical 8.5 W bulb.
const FULL_WATTS = 8.5;

const MOODS = { cozy: ['Cozy & Relaxed', 'Warm lights, peaceful vibes.'] };

function greeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good morning!';
  if (hour >= 12 && hour < 18) return 'Good afternoon!';
  return 'Good evening!';
}

export function Home({ go }) {
  const { lights, rooms, scenes, call } = useHome();
  const [search, setSearch] = useState('');
  const [addingRoom, setAddingRoom] = useState(false);

  const all = summarize(lights);
  const offline = lights.filter(({ online }) => !online).length;
  const activeRooms = rooms.filter((room) => summarize(lightsInRoom(lights, room)).on).length;
  const activeScenes = scenes.filter((scene) => isSceneActive(scene, sceneLights(scene, lights)));
const watts = Math.round(lights.reduce((sum, { online, state }) => sum + (online && state.on ? (FULL_WATTS * (state.dimming ?? 100)) / 100 : 0), 0));
  const featured = [...scenes].sort((a, b) => ORDER(a) - ORDER(b)).slice(0, 4);
  const active = activeScenes[0];
  const [mood, moodText] = !all.online ? ['Lights offline', offlineAdvice(lights)] : !all.on ? ['Lights off', 'Resting until you need them.'] : active ? (MOODS[active.id] ?? [active.name, active.description]) : [all.label, `Set to ${all.dimming}% brightness.`];

  const results = [
    ...lights.map(({ id, name }) => ({ key: id, name, icon: 'bulb', onSelect: () => go('devices', id) })),
    ...rooms.map(({ id, name }) => ({ key: id, name, icon: 'home', onSelect: () => go('rooms', id) })),
    ...scenes.map(({ id, name }) => ({ key: id, name, icon: 'sparkle', onSelect: () => go('scenes', id) })),
  ].filter(({ name }) => matches(search, name));

  return (
    <>
      <PageHeader title={greeting()} subtitle={all.on ? 'Your home looks cozy.' : 'Your lights are resting.'} placeholder="Search devices, rooms, or scenes..." search={search} onSearch={setSearch} results={results} onOpenSettings={() => go('settings')} />

      <div className="stats">
        <StatCard icon="bulb" value={lights.length} label="Connected lights" note={offline ? `${offline} offline` : 'All online'} dot={offline ? 'red' : 'green'} />
        <StatCard icon="home" tone="warm" value={activeRooms} label="Active rooms" note={`of ${plural(rooms.length, 'room')}`} />
        <StatCard icon="circlePlay" tone="warm" value={activeScenes.length} label="Active scenes" note={active ? active.name : 'None right now'} />
        <StatCard icon="leaf" tone="green" value={`${watts} W`} label="Energy usage" note="Estimate, right now" aside={<SignalBars bars={Math.ceil((watts / (lights.length * FULL_WATTS)) * 4)} />} />
      </div>

      <div className="home-main">
        <section className="hero" style={{ '--photo': `url(${photo('hero-home')})` }}>
          <div className="hero-text">
            <span className="eyebrow">Scenes &amp; current mood</span>
            <h2>{mood}</h2>
            <p>{moodText}</p>
            <Button icon="sparkle" variant="glow" onClick={() => go('scenes', active?.id)}>
              Edit Mood
            </Button>
          </div>
          <blockquote>
            A calmer home
            <br />
            brighter tomorrows.
          </blockquote>
          <div className="hero-scenes">
            {featured.map((scene) => (
              <button key={scene.id} type="button" className="mini-scene" aria-pressed={activeScenes.includes(scene)} disabled={!all.online} onClick={() => call('applyScene', scene.id)}>
                <img src={photo(scene.photo)} alt="" />
                <span>
                  <strong>{scene.name}</strong>
                  <small>{scene.description}</small>
                </span>
                <i className="play">
                  <Icon name="play" size={16} filled />
                </i>
              </button>
            ))}
            <button type="button" className="mini-scene mini-scene-more" onClick={() => go('scenes')}>
              <i className="play">
                <Icon name="more" />
              </i>
              More scenes
            </button>
          </div>
        </section>

        <section className="panel quick-panel">
          <div className="panel-header">
            <h2>Quick Control</h2>
            <Button icon="bulb" disabled={!all.online} onClick={() => call('setLights', all.ids, { on: true })}>
              All On
            </Button>
            <Button icon="power" variant="blue" disabled={!all.online} onClick={() => call('setLights', all.ids, { on: false })}>
              All Off
            </Button>
          </div>
          <Controls target={all} onChange={(change) => call('setLights', all.ids, change)} />
        </section>
      </div>

      <div className="section-header">
        <h2>Rooms</h2>
        <button type="button" className="text-link" onClick={() => go('rooms')}>
          View All
        </button>
      </div>
      <div className="room-tiles">
        {rooms.slice(0, 4).map((room) => (
          <RoomTile key={room.id} room={room} onOpen={() => go('rooms', room.id)} />
        ))}
        {rooms.length < 4 && (
          <button type="button" className="add-tile" onClick={() => setAddingRoom(true)}>
            <Icon name="plus" size={24} />
            Add a room
          </button>
        )}
      </div>
      {addingRoom && <RoomEditor onClose={() => setAddingRoom(false)} />}
    </>
  );
}

// The four scenes shown on Home keep the design's order. Favorites come before the rest.
const FIRST = ['cozy', 'focus', 'movie', 'sunset'];
const ORDER = ({ id, favorite, custom }) => (custom && favorite ? -1 : FIRST.includes(id) ? FIRST.indexOf(id) : 10);

/** macOS reports a blocked app and an unreachable light with the same error, so this only suggests the cause. */
function offlineAdvice(lights) {
  const mayBeBlocked = navigator.platform.startsWith('Mac') && lights.some(({ problem }) => problem === 'EHOSTUNREACH');
  if (mayBeBlocked) return 'macOS may be blocking Lumiwiz. Check System Settings > Privacy & Security > Local Network.';
  return 'Check their power and your network.';
}
