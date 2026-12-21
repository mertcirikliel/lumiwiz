import { SceneCard } from '../components/SceneCard.jsx';
import { scenesFor } from '../scenes.js';

export function Scenes({ light, onChange }) {
  const scenes = scenesFor(light.features);
  return (
    <>
      <header className="page-header">
        <div>
          <h1>Scenes</h1>
          <p>Choose an atmosphere for {light.name}.</p>
        </div>
      </header>
      {scenes.length === 0 && <p>This device has no scenes.</p>}
      {['Static', 'Dynamic'].map((group) => {
        const items = scenes.filter((scene) => scene.group === group);
        if (items.length === 0) return null;
        return (
          <section key={group}>
            <h2 className="section-title">{group}</h2>
            <div className="scene-grid">
              {items.map((scene) => (
                <SceneCard key={scene.id} scene={scene} active={light.state.on && light.state.sceneId === scene.id} disabled={!light.online} onApply={() => onChange({ sceneId: scene.id })} />
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}
