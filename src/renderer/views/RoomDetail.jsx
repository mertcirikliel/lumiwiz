import { useState } from 'react';
import { AddLight } from '../components/AddLight.jsx';
import { AutomationIcon } from '../components/AutomationIcon.jsx';
import { Button, Menu, Toggle } from '../components/basics.jsx';
import { Slider, Swatches, WhiteSlider } from '../components/Controls.jsx';
import { GlowBulb, Icon } from '../components/Icon.jsx';
import { RoomEditor, lightsInRoom } from '../components/rooms.jsx';
import { isSceneActive, lookColor, lookName, plural, summarize } from '../looks.js';
import { photo } from '../photos.js';
import { describeTrigger } from '../times.js';
import { useHome } from '../useHome.js';

const KIND_NAMES = { bulb: 'Bulb', lamp: 'Lamp', strip: 'Light Strip' };
const QUICK_SCENES = ['cozy', 'movie', 'reading', 'party'];

export function RoomDetail({ room, go }) {
  const { lights, scenes, automations, call } = useHome();
  const [mode, setMode] = useState('lights');
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);

  const members = lightsInRoom(lights, room);
  const target = summarize(members);
  const { online, features, ids } = target;
  const change = (patch) => call('setLights', ids, patch);
  const active = scenes.find((scene) => isSceneActive(scene, members));
  const quick = [...scenes].sort((a, b) => rank(a) - rank(b)).slice(0, 4);
  const related = automations.filter(({ actions }) => actions.some(({ roomId }) => roomId === null || roomId === room.id));
  const unassigned = lights.filter(({ roomId }) => roomId !== room.id);

  return (
    <>
      <div className="breadcrumb">
        <Icon name="home" size={17} />
        <button type="button" onClick={() => go('rooms')}>
          Rooms
        </button>
        /<strong>{room.name}</strong>
      </div>
      <header className="room-header">
        <GlowBulb color={target.color} on={target.on} size={30} />
        <div>
          <h1>{room.name}</h1>
          <p>{room.description}</p>
        </div>
        <Button icon="pencil" onClick={() => setEditing(true)}>
          Edit Room
        </Button>
      </header>

      <section className="hero room-hero" style={{ '--photo': `url(${photo(room.photo === 'room-living' ? 'hero-room' : room.photo)})` }}>
        <div className="hero-text">
          <span className="eyebrow">Room atmosphere</span>
          <h2>{active ? active.name : target.on ? target.label : 'Resting'}</h2>
          <p>{active ? active.description : target.on ? `Set to ${target.dimming}% brightness.` : 'The lights in this room are off.'}</p>
          <div className="facts">
            <span className={target.on ? 'dot dot-green' : 'dot dot-grey'}>{plural(target.onCount, 'light')} on</span>
            <span>
              <Icon name="thermometer" size={16} /> {target.label}
            </span>
            <span>
              <Icon name="home" size={16} /> {room.name}
            </span>
          </div>
        </div>
        <button type="button" className="room-power" aria-pressed={target.on} disabled={!online} onClick={() => change({ on: !target.on })}>
          <i>
            <Icon name="power" size={24} />
          </i>
          <span>
            <strong>{target.on ? 'Room is On' : 'Room is Off'}</strong>
            <small>{target.count === 0 ? 'No lights yet' : `${target.onCount} of ${plural(target.count, 'light')} on`}</small>
          </span>
        </button>
        <blockquote>
          Good light
          <br />
          makes good moments.
        </blockquote>
      </section>

      <div className="room-columns">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Room Controls</h2>
              <p>Control all lights in this room</p>
            </div>
            <div className="segments">
              <button type="button" aria-pressed={mode === 'lights'} onClick={() => setMode('lights')}>
                <Icon name="bulb" size={16} /> Lights
              </button>
              <button type="button" aria-pressed={mode === 'scene'} onClick={() => setMode('scene')}>
                <Icon name="circlePlay" size={16} /> Scene
              </button>
            </div>
          </div>
          {mode === 'lights' ? (
            <div className="room-controls">
              <div>
                <span className="tile tile-warm"><Icon name="bulb" size={24} /></span>
                <span>
                  Master Power
                  <small>Turn all lights on or off</small>
                </span>
                <Toggle checked={target.on} disabled={!online} label="Master power" onChange={(on) => change({ on })} />
              </div>
              <div>
                <span className="tile tile-warm"><Icon name="sun" size={24} /></span>
                <span>Brightness</span>
                <Slider value={target.dimming} label="Brightness" disabled={!online || !features.dimming} onChange={(dimming) => change({ dimming })} />
                <output>{target.dimming}%</output>
              </div>
              <div>
                <span className="tile tile-warm"><Icon name="thermometer" size={24} /></span>
                <span>Color Temperature</span>
                <WhiteSlider look={target.look} kelvin={target.kelvin} disabled={!online || !features.temp} onChange={(temp) => change({ temp })} />
                <output>{target.look.temp ? `${target.look.temp}K` : '–'}</output>
              </div>
              <div>
                <span className="tile tile-color" />
                <span>Color</span>
                <Swatches look={target.look} disabled={!online || !features.color} onChange={change} />
              </div>
            </div>
          ) : (
            <div className="scene-chips">
              {scenes.map((scene) => (
                <button key={scene.id} type="button" className="pill" aria-pressed={isSceneActive(scene, members)} disabled={!online} onClick={() => call('applyScene', scene.id, ids)}>
                  {scene.name}
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="panel">
          <div className="section-header">
            <h2>Quick Scenes for This Room</h2>
            <button type="button" className="text-link" onClick={() => go('scenes')}>
              View All
            </button>
          </div>
          <div className="quick-scenes">
            {quick.map((scene) => (
              <button key={scene.id} type="button" className="mini-scene" aria-pressed={scene === active} disabled={!online} onClick={() => call('applyScene', scene.id, ids)}>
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
          </div>
        </section>
      </div>

      <div className="room-columns room-columns-wide">
        <section className="panel">
          <div className="section-header">
            <h2>Devices in This Room ({members.length})</h2>
            <Menu
              className="button"
              label="Add device"
              trigger={<><Icon name="home" size={16} /> Add Device</>}
              items={[
                ...unassigned.map(({ id, name }) => ({ name, icon: 'bulb', onSelect: () => call('updateLight', id, { roomId: room.id }) })),
                { name: 'Find a new light', icon: 'search', onSelect: () => setAdding(true) },
              ]}
            />
          </div>
          <div className="device-cards">
            {members.map((light) => (
              <article key={light.id} className="device-card" style={{ '--color': light.online && light.state.on ? lookColor(light.state) : '#3a3f4d' }}>
                <div className="device-art">
                  <Icon name={light.kind} size={54} />
                  <Toggle checked={light.online && light.state.on} disabled={!light.online} label={light.name} onChange={(on) => call('setLights', [light.id], { on })} />
                </div>
                <div className="device-card-body">
                  <strong className={light.online ? 'dot dot-green' : 'dot dot-red'}>{light.name}</strong>
                  <Menu
                    label={`Options for ${light.name}`}
                    trigger={<Icon name="more" size={18} />}
                    items={[
                      { name: 'Show details', icon: 'bulb', onSelect: () => go('devices', light.id) },
                      { name: 'Identify', icon: 'sun', disabled: !light.online, onSelect: () => call('identify', light.id) },
                      { name: 'Remove from room', icon: 'close', onSelect: () => call('updateLight', light.id, { roomId: null }) },
                    ]}
                  />
                  <span>{KIND_NAMES[light.kind]}</span>
                  <span>
                    <Icon name="sun" size={16} /> {light.state.on ? `${light.state.dimming ?? 100}%` : 'Off'}
                  </span>
                  <span>
                    <i className="color-dot" /> {lookName(light.state)}
                  </span>
                </div>
              </article>
            ))}
            {members.length === 0 && <p className="hint">Add a light to control this room.</p>}
          </div>
        </section>

        <section className="panel">
          <div className="section-header">
            <h2>Room Automations</h2>
            <button type="button" className="text-link" onClick={() => go('automation')}>
              View All
            </button>
          </div>
          <div className="room-automations">
            {related.slice(0, 3).map((automation) => (
              <div key={automation.id}>
                <AutomationIcon name={automation.icon} />
                <button type="button" onClick={() => go('automation', automation.id)}>
                  <strong>{automation.name}</strong>
                  <small>{describeTrigger(automation)}</small>
                </button>
                <Toggle checked={automation.enabled} label={automation.name} onChange={(enabled) => call('saveAutomation', { ...automation, enabled })} />
              </div>
            ))}
          </div>
          <Button icon="plus" onClick={() => go('automation', 'new')}>
            Add Automation
          </Button>
        </section>
      </div>
      {editing && <RoomEditor room={room} onClose={() => setEditing(false)} onDeleted={() => go('rooms')} />}
      {adding && <AddLight onClose={() => setAdding(false)} />}
    </>
  );
}

const rank = ({ id }) => (QUICK_SCENES.includes(id) ? QUICK_SCENES.indexOf(id) : 10);
