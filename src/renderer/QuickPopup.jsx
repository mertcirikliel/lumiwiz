import { useEffect, useState } from 'react';
import { Button, Toggle } from './components/basics.jsx';
import { Controls } from './components/Controls.jsx';
import { featured } from './components/scenes.jsx';
import { Icon } from './components/Icon.jsx';
import { describeLook, isSceneActive, summarize } from './looks.js';
import { HomeProvider, useHomeState } from './useHome.js';

/** The menu bar popup. */
export function QuickPopup() {
  const home = useHomeState();
  const [target, setTarget] = useState('all');

  useEffect(() => {
    const closeOnEscape = (event) => event.key === 'Escape' && window.close();
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, []);

  if (!home) return null;
  const { lights, rooms, scenes, error, call, change } = home;
  const openApp = () => window.lumiwiz.openMainWindow();
  if (lights.length === 0) {
    return (
      <div className="popup popup-empty">
        <p>No lights yet.</p>
        <Button variant="primary" onClick={openApp}>
          Find your light
        </Button>
      </div>
    );
  }

  const chosen = target === 'all' ? lights : lights.filter(({ id, roomId }) => id === target || roomId === target);
  const summary = summarize(chosen.length > 0 ? chosen : lights);

  return (
    <HomeProvider value={home}>
      <div className="popup">
        <div className="popup-header">
          <div>
            {lights.length === 1 ? (
              <strong>{lights[0].name}</strong>
            ) : (
              <select value={target} aria-label="Lights" onChange={(event) => setTarget(event.target.value)}>
                <option value="all">All lights</option>
                <optgroup label="Rooms">{rooms.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</optgroup>
                <optgroup label="Lights">{lights.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</optgroup>
              </select>
            )}
            <small>{error ?? (!summary.online ? 'Offline' : summary.on ? describeLook({ ...summary.look, dimming: summary.dimming }) : 'Off')}</small>
          </div>
          <Toggle checked={summary.on} disabled={!summary.online} label="Power" onChange={(on) => change(summary, { on })} />
          <button type="button" className="square" aria-label="Open Lumiwiz" title="Open Lumiwiz" onClick={openApp}>
            <Icon name="expand" size={18} />
          </button>
        </div>
        <Controls target={summary} onChange={(patch) => change(summary, patch)} />
        <div className="popup-scenes">
          {featured(scenes, 4).map((scene) => (
            <button key={scene.id} type="button" className="pill" aria-pressed={isSceneActive(scene, chosen)} disabled={!summary.online} onClick={() => call('applyScene', scene.id, summary.ids)}>
              {scene.name}
            </button>
          ))}
        </div>
      </div>
    </HomeProvider>
  );
}
