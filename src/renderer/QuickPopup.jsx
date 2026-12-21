import { useEffect, useState } from 'react';
import { Controls, Toggle } from './components/Controls.jsx';
import { Icon } from './components/Icon.jsx';
import { describeLight } from './color.js';
import { FAVORITES, scenesFor } from './scenes.js';
import { useLights } from './useLights.js';

export function QuickPopup() {
  const { lights, error, set } = useLights();
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    const closeOnEscape = (event) => event.key === 'Escape' && window.close();
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, []);

  if (!lights) return null;
  const light = lights.find(({ id }) => id === selectedId) ?? lights[0];
  const openButton = (
    <button type="button" className="icon-button" aria-label="Open Lumiwiz" title="Open Lumiwiz" onClick={() => window.lumiwiz.openMainWindow()}>
      <Icon name="expand" size={18} />
    </button>
  );

  if (!light) {
    return (
      <div className="popup popup-empty">
        <p>No lights yet.</p>
        <button type="button" className="button button-primary" onClick={() => window.lumiwiz.openMainWindow()}>
          Find your light
        </button>
      </div>
    );
  }

  const change = (patch) => set(light.id, patch);
  const favorites = scenesFor(light.features).filter(({ id }) => FAVORITES.includes(id));
  return (
    <div className="popup">
      <div className="panel-header">
        <div>
          {lights.length > 1 ? (
            <select value={light.id} aria-label="Light" onChange={(event) => setSelectedId(event.target.value)}>
              {lights.map(({ id, name }) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          ) : (
            <h2>{light.name}</h2>
          )}
          <small>{error ?? describeLight(light)}</small>
        </div>
        <Toggle checked={light.online && light.state.on} disabled={!light.online} label="Power" onChange={(on) => change({ on })} />
        {openButton}
      </div>
      <Controls light={light} onChange={change} />
      <div className="popup-footer">
        {favorites.map((scene) => (
          <button key={scene.id} type="button" className="chip" aria-pressed={light.state.on && light.state.sceneId === scene.id} disabled={!light.online} onClick={() => change({ sceneId: scene.id })}>
            {scene.name}
          </button>
        ))}
      </div>
    </div>
  );
}
