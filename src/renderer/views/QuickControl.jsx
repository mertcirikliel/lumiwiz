import { useState } from 'react';
import { Button, Filters, Toggle } from '../components/basics.jsx';
import { Controls } from '../components/Controls.jsx';
import { Icon } from '../components/Icon.jsx';
import { PageHeader, matches } from '../components/PageHeader.jsx';
import { lightsInRoom } from '../components/rooms.jsx';
import { isSceneActive, summarize } from '../looks.js';
import { photo } from '../photos.js';
import { useHome } from '../useHome.js';

export function QuickControl({ go }) {
  const { lights, rooms, scenes, call } = useHome();
  const [search, setSearch] = useState('');
  const [targetId, setTargetId] = useState('all');

  const options = [
    { id: 'all', name: 'All Lights', icon: 'layers', members: lights },
    ...rooms.map((room) => ({ id: room.id, name: room.name, icon: 'home', members: lightsInRoom(lights, room) })),
    ...lights.map((light) => ({ id: light.id, name: light.name, icon: light.kind, members: [light] })),
  ].filter(({ members }) => members.length > 0);
  const { name, members } = options.find(({ id }) => id === targetId) ?? options[0];
  const target = summarize(members);

  return (
    <>
      <PageHeader title="Quick Control" subtitle="Also one click away in your menu bar." placeholder="Search rooms, lights, or scenes..." search={search} onSearch={setSearch} onOpenSettings={() => go('settings')} />
      <div className="toolbar">
        <Filters value={targetId} onChange={setTargetId} options={options.filter((option) => matches(search, option.name) || option.id === targetId)} />
      </div>
      <div className="split split-quick">
        <section className="panel quick-panel">
          <div className="panel-header">
            <h2>{name}</h2>
            <Toggle checked={target.on} disabled={!target.online} label={name} onChange={(on) => call('setLights', target.ids, { on })} />
          </div>
          <Controls target={target} onChange={(change) => call('setLights', target.ids, change)} />
        </section>
        <section className="panel">
          <div className="section-header">
            <h2>Scenes</h2>
            <Button icon="pencil" onClick={() => go('scenes')}>
              Edit
            </Button>
          </div>
          <div className="quick-scenes quick-scenes-3">
            {scenes.map((scene) => (
              <button key={scene.id} type="button" className="mini-scene" aria-pressed={isSceneActive(scene, members)} disabled={!target.online} onClick={() => call('applyScene', scene.id, target.ids)}>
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
    </>
  );
}
