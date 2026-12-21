import { Controls, Toggle } from '../components/Controls.jsx';
import { Icon } from '../components/Icon.jsx';
import { RoomArt } from '../components/RoomArt.jsx';
import { SceneCard } from '../components/SceneCard.jsx';
import { describeLight, lightColor } from '../color.js';
import { FAVORITES, scenesFor } from '../scenes.js';

function greeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good morning!';
  if (hour >= 12 && hour < 18) return 'Good afternoon!';
  return 'Good evening!';
}

export function Home({ lights, light, onSelect, onChange, onChangeAll, onShowScenes }) {
  const { state, online } = light;
  const scenes = scenesFor(light.features);
  const favorites = FAVORITES.map((id) => scenes.find((s) => s.id === id)).filter(Boolean);
  const onCount = lights.filter((l) => l.online && l.state.on).length;

  return (
    <>
      <header className="page-header">
        <div>
          <h1>{greeting()}</h1>
          <p>{lights.length === 1 ? `${light.name} is ${online ? (state.on ? 'on' : 'off') : 'offline'}.` : `${onCount} of ${lights.length} lights are on.`}</p>
        </div>
        {lights.length > 1 && (
          <div className="button-row">
            <button type="button" className="button" onClick={() => onChangeAll({ on: true })}>
              All on
            </button>
            <button type="button" className="button" onClick={() => onChangeAll({ on: false })}>
              All off
            </button>
          </div>
        )}
      </header>

      <div className="home-grid">
        <section className="hero">
          <RoomArt color={lightColor(state)} brightness={state.dimming ?? 100} on={online && state.on} />
          <div className="hero-text">
            <span className="eyebrow">Current mood</span>
            <h2>{describeLight(light)}</h2>
            <p>{online && state.on && state.dimming ? `${light.name} at ${state.dimming}%` : light.name}</p>
          </div>
          {favorites.length > 0 && (
            <div className="hero-scenes">
              {favorites.map((scene) => (
                <SceneCard key={scene.id} scene={scene} active={state.on && state.sceneId === scene.id} disabled={!online} onApply={() => onChange({ sceneId: scene.id })} />
              ))}
              <button type="button" className="scene-card more-scenes" onClick={onShowScenes}>
                <Icon name="scenes" size={24} />
                More scenes
              </button>
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2>Quick Control</h2>
            <Toggle checked={online && state.on} disabled={!online} label={`Turn ${light.name} on or off`} onChange={(on) => onChange({ on })} />
          </div>
          <Controls light={light} onChange={onChange} />
        </section>
      </div>

      {lights.length > 1 && (
        <section>
          <h2 className="section-title">Lights</h2>
          <div className="light-grid">
            {lights.map((item) => (
              <button key={item.id} type="button" className="light-card" aria-pressed={item.id === light.id} onClick={() => onSelect(item.id)}>
                <span className="light-dot" style={{ '--color': item.online && item.state.on ? lightColor(item.state) : '#3a4156' }} />
                <span>
                  <strong>{item.name}</strong>
                  <small>{describeLight(item)}</small>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
