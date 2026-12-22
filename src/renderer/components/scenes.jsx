import { describeLook, isSceneActive } from '../looks.js';
import { useHome } from '../useHome.js';
import { Menu } from './basics.jsx';
import { Photo } from './Photo.jsx';

export function ApplyButton({ active, disabled, name, onClick }) {
  return (
    <button type="button" className="button apply" aria-label={`Apply ${name}`} aria-pressed={active} disabled={disabled} onClick={onClick}>
      {active ? 'Applied' : 'Apply'}
    </button>
  );
}

/** A small scene card. Only its button applies the scene, to the given lights. */
export function SceneTile({ scene, lights, lightIds = null }) {
  const { call } = useHome();
  const active = isSceneActive(scene, lights);
  return (
    <article className="scene-tile" data-active={active} title={describeLook(scene.look)}>
      <Photo name={scene.photo} />
      <strong>{scene.name}</strong>
      <ApplyButton active={active} name={scene.name} disabled={!lights.some(({ online }) => online)} onClick={() => call('applyScene', scene.id, lightIds)} />
    </article>
  );
}

/** A menu that applies any scene to the given lights. */
export function SceneMenu({ lights, trigger, className, label }) {
  const { scenes, call } = useHome();
  const online = lights.filter((light) => light.online);
  return (
    <Menu
      {...{ trigger, className, label }}
      items={scenes.map((scene) => ({
        name: scene.name,
        icon: 'sparkle',
        disabled: online.length === 0,
        onSelect: () => call('applyScene', scene.id, online.map(({ id }) => id)),
      }))}
    />
  );
}

/** Favorites first, and then in the order they were added. */
export const featured = (scenes, count) => [...scenes].sort((a, b) => b.favorite - a.favorite).slice(0, count);
