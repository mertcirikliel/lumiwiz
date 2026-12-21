import { Icon } from './Icon.jsx';

export function SceneCard({ scene, active, disabled, onApply }) {
  const [light, dark] = scene.colors;
  return (
    <button type="button" className="scene-card" aria-pressed={active} disabled={disabled} onClick={onApply} style={{ '--light': light, '--dark': dark }}>
      <span className="scene-art">
        <Icon name="bulb" size={30} />
      </span>
      <span className="scene-name">{scene.name}</span>
      <span className="scene-group">{scene.group}</span>
    </button>
  );
}
