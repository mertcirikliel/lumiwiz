import { useRef, useState } from 'react';
import { WIZ_SCENES } from '../../shared/wizScenes.js';
import { Button, Choice, Heart, Menu } from '../components/basics.jsx';
import { Icon } from '../components/Icon.jsx';
import { PageHeader, SearchField, matches } from '../components/PageHeader.jsx';
import { Photo } from '../components/Photo.jsx';
import { ApplyButton } from '../components/scenes.jsx';
import { useRemovals } from '../dialogs.jsx';
import { describeLook, isSceneActive, sceneLights } from '../looks.js';
import { useNavigation } from '../navigation.js';
import { useHome } from '../useHome.js';
import { SceneEditor } from './SceneEditor.jsx';

/** From this many scenes on, a search field helps. */
const MANY_SCENES = 16;

function exportScene({ name, description, photo, look }) {
  const url = URL.createObjectURL(new Blob([JSON.stringify([{ name, description, photo, look }], null, 2)], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: `${name}.json` }).click();
  URL.revokeObjectURL(url);
}

/** The id is of the scene to edit, "new" for a new one, or null for the list. */
export function Scenes({ id }) {
  const { scenes } = useHome();
  const scene = scenes.find((item) => item.id === id);
  return scene || id === 'new' ? <SceneEditor scene={scene} /> : <SceneList />;
}

function SceneList() {
  const { scenes, call, setError } = useHome();
  const { go } = useNavigation();
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const fileInput = useRef(null);
  const shown = scenes.filter(({ name, favorite }) => (filter === 'all' || favorite) && matches(search, name));

  const importFile = async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    try {
      await call('importScenes', JSON.parse(await file.text()));
    } catch {
      setError('That file has no Lumiwiz scenes');
    }
  };

  return (
    <>
      <PageHeader title="Scenes">
        <Choice label="Show" value={filter} onChange={setFilter} options={[{ id: 'all', name: 'All' }, { id: 'favorites', name: 'Favorites' }, { id: 'wiz', name: 'WiZ effects' }]} />
        <span className="spacer" />
        {scenes.length >= MANY_SCENES && filter !== 'wiz' && <SearchField value={search} onChange={setSearch} label="Find a scene" />}
        <Button onClick={() => fileInput.current.click()}>Import</Button>
        <Button icon="plus" variant="primary" onClick={() => go('scenes', 'new')}>
          New scene
        </Button>
        <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={importFile} />
      </PageHeader>
      {filter === 'wiz' ? (
        <WizEffects />
      ) : (
        <div className="scene-cards">
          {shown.map((scene) => (
            <SceneCard key={scene.id} scene={scene} />
          ))}
        </div>
      )}
      {filter !== 'wiz' && shown.length === 0 && <p className="hint">{search.trim() ? 'No scene matches.' : filter === 'favorites' ? 'Click the heart on a scene to keep it here.' : 'No scenes yet.'}</p>}
    </>
  );
}

function SceneCard({ scene }) {
  const { lights, rooms, call } = useHome();
  const { go } = useNavigation();
  const { removeScene } = useRemovals();
  const { id, name, photo, favorite, roomIds, look } = scene;
  const targets = sceneLights(scene, lights);
  const active = isSceneActive(scene, targets);
  const where = roomIds && (rooms.filter((room) => roomIds.includes(room.id)).map((room) => room.name).join(', ') || 'No rooms');
  const facts = [describeLook(look), where].filter(Boolean).join(' · ');
  return (
    <article className="scene-card" data-active={active}>
      <Photo name={photo} />
      <Heart active={favorite} label={name} onChange={(next) => call('saveScene', { ...scene, favorite: next })} />
      <strong>{name}</strong>
      <small title={facts}>{facts}</small>
      <div className="scene-actions">
        <ApplyButton active={active} name={name} disabled={!targets.some(({ online }) => online)} onClick={() => call('applyScene', id)} />
        <button type="button" className="square" aria-label={`Edit ${name}`} title="Edit" onClick={() => go('scenes', id)}>
          <Icon name="pencil" size={18} />
        </button>
        <Menu
          className="square"
          label={`More for ${name}`}
          trigger={<Icon name="more" size={18} />}
          items={[
            { name: 'Duplicate', icon: 'copy', onSelect: () => call('saveScene', { ...scene, id: undefined, name: `${name} copy`.slice(0, 40) }) },
            { name: 'Export', icon: 'upload', onSelect: () => exportScene(scene) },
            { name: 'Delete', icon: 'trash', danger: true, onSelect: () => removeScene(scene) },
          ]}
        />
      </div>
    </article>
  );
}

/** The looks built into WiZ lights, many of which move or change color. */
function WizEffects() {
  const { lights, call } = useHome();
  const online = lights.filter((light) => light.online);
  return (
    <div className="effect-cards">
      {WIZ_SCENES.map(({ id, name, colors }) => {
        const active = online.length > 0 && online.every(({ state }) => state.on && state.sceneId === id);
        return (
          <article key={id} className="effect-card" data-active={active} style={{ '--light': colors[0], '--dark': colors[1] }}>
            <strong>{name}</strong>
            <ApplyButton active={active} name={name} disabled={online.length === 0} onClick={() => call('setLights', online.map((light) => light.id), { sceneId: id })} />
          </article>
        );
      })}
    </div>
  );
}
