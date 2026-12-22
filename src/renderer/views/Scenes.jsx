import { useRef, useState } from 'react';
import { Button, Filters, Heart, Menu, Select } from '../components/basics.jsx';
import { Slider, Swatches, WhiteSlider } from '../components/Controls.jsx';
import { Icon } from '../components/Icon.jsx';
import { PageHeader, matches } from '../components/PageHeader.jsx';
import { PhotoPicker } from '../components/PhotoPicker.jsx';
import { CheckList, lightsInRoom } from '../components/rooms.jsx';
import { WIZ_SCENES } from '../../shared/wizScenes.js';
import { useDialogs, useRemovals, useUnsaved } from '../dialogs.jsx';
import { SWATCHES, isSceneActive, lookName, plural, sceneLights } from '../looks.js';
import { photo } from '../photos.js';
import { useDraft } from '../useDraft.js';
import { useHome } from '../useHome.js';
import { LayoutSwitch } from './Rooms.jsx';

const BLANK = { name: 'New scene', description: '', photo: 'scene-cozy', favorite: false, roomIds: null, look: { temp: 2700, dimming: 70 } };
const PALETTE = [...SWATCHES, { name: 'Pink', change: { rgb: [255, 80, 120] }, color: '#ff8d9d' }];
const KELVIN = [2200, 6500];

const roomNames = (scene, rooms) => (scene.roomIds ? rooms.filter(({ id }) => scene.roomIds.includes(id)).map(({ name }) => name) : ['All rooms']);

function Tags({ names, limit = 2 }) {
  return (
    <div className="tags">
      {names.slice(0, limit).map((name) => (
        <span key={name}>{name}</span>
      ))}
      {names.length > limit && <span>+{names.length - limit}</span>}
      {names.length === 0 && <span>No rooms</span>}
    </div>
  );
}

function exportScene({ name, description, photo: photoName, look }) {
  const url = URL.createObjectURL(new Blob([JSON.stringify([{ name, description, photo: photoName, look }], null, 2)], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: `${name}.json` }).click();
  URL.revokeObjectURL(url);
}

export function Scenes({ go, selectedId }) {
  const { lights, rooms, scenes, automations, call, setError } = useHome();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('default');
  const [layout, setLayout] = useState('grid');
  const [currentId, setCurrentId] = useState(selectedId ?? scenes[0]?.id ?? 'new');
  const fileInput = useRef(null);
  const { leave } = useDialogs();
  const { removeScene } = useRemovals();
  const open = (id) => id !== (current.id ?? 'new') && leave(() => setCurrentId(id));

  const inRoutine = ({ id }) => automations.some(({ actions }) => actions.some(({ set }) => set.scene === id));
  const lists = {
    all: scenes,
    favorites: scenes.filter(({ favorite }) => favorite),
    mine: scenes.filter(({ custom }) => custom),
    routine: scenes.filter(inRoutine),
  };
  const shown = (lists[filter] ?? []).filter(({ name, description }) => matches(search, name, description));
  if (sort === 'name') shown.sort((a, b) => a.name.localeCompare(b.name));
  const wizShown = WIZ_SCENES.filter(({ name }) => matches(search, name));
  const current = currentId === 'new' ? BLANK : (scenes.find(({ id }) => id === currentId) ?? scenes[0] ?? BLANK);
  const allIds = lights.filter(({ online }) => online).map(({ id }) => id);

  const showCreated = (id) => {
    setCurrentId(id);
    setSearch('');
    if (filter !== 'mine') setFilter('all');
  };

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
      <PageHeader title="Scenes" subtitle="Create the perfect atmosphere for every moment." placeholder="Search scenes..." search={search} onSearch={setSearch} onOpenSettings={() => go('settings')} />
      <div className="split split-scenes">
        <div>
          <div className="toolbar">
            <Filters
              value={filter}
              onChange={setFilter}
              options={[
                { id: 'all', name: 'All Scenes', icon: 'heart' },
                { id: 'favorites', name: 'Favorites', icon: 'heart' },
                { id: 'mine', name: 'My Scenes', icon: 'person' },
                { id: 'wiz', name: 'Studio', icon: 'grid' },
                { id: 'routine', name: 'Routine', icon: 'sun' },
              ]}
            />
          </div>
          <div className="list-header">
            {plural(filter === 'wiz' ? wizShown.length : shown.length, 'Scene')}
            {filter !== 'wiz' && (
              <>
                <Select label="Sort scenes" value={sort} onChange={setSort} options={[{ value: 'default', name: 'Sort by: Added' }, { value: 'name', name: 'Sort by: Name' }]} />
                <LayoutSwitch value={layout} onChange={setLayout} />
              </>
            )}
          </div>
          {filter === 'wiz' ? (
            <div className="wiz-scenes">
              {wizShown.map(({ id, name, group, colors }) => (
                <button key={id} type="button" className="wiz-scene" style={{ '--light': colors[0], '--dark': colors[1] }} disabled={allIds.length === 0} aria-pressed={lights.some(({ state }) => state.on && state.sceneId === id)} onClick={() => call('setLights', allIds, { sceneId: id })}>
                  <strong>{name}</strong>
                  <small>{group}</small>
                </button>
              ))}
            </div>
          ) : (
            <div className={`scene-cards scene-cards-${layout}`}>
              {shown.map((scene) => (
                <article key={scene.id} className="scene-card" aria-current={scene === current} data-active={isSceneActive(scene, sceneLights(scene, lights))}>
                  <button type="button" className="scene-photo" aria-label={`Show ${scene.name}`} onClick={() => open(scene.id)}>
                    <img src={photo(scene.photo)} alt="" />
                  </button>
                  <Heart active={scene.favorite} label={scene.name} onChange={(favorite) => call('saveScene', { ...scene, favorite })} />
                  <div className="scene-card-body">
                    <h3>{scene.name}</h3>
                    <p>{scene.description}</p>
                    <Tags names={roomNames(scene, rooms)} />
                    <div className="row">
                      <button type="button" className="apply" disabled={allIds.length === 0} onClick={() => call('applyScene', scene.id)}>
                        <i><Icon name="play" size={12} filled /></i> Apply
                      </button>
                      <button type="button" className="square" aria-label={`Edit ${scene.name}`} onClick={() => open(scene.id)}>
                        <Icon name="pencil" size={17} />
                      </button>
                      <Menu className="square" label={`Options for ${scene.name}`} trigger={<Icon name="more" size={18} />} items={sceneActions(scene, call, removeScene)} />
                    </div>
                  </div>
                </article>
              ))}
              <button type="button" className="new-scene" onClick={() => open('new')}>
                <i><Icon name="plus" size={26} /></i>
                <strong>Create a New Scene</strong>
                Design your perfect lighting moment.
              </button>
            </div>
          )}
        </div>
        <div>
          <div className="toolbar toolbar-end">
            <Button icon="plus" variant="glow" onClick={() => open('new')}>
              Create Scene
            </Button>
            <Button icon="upload" onClick={() => fileInput.current.click()}>
              Import
            </Button>
            <Button icon="heart" aria-pressed={filter === 'favorites'} onClick={() => setFilter(filter === 'favorites' ? 'all' : 'favorites')}>
              Favorites
            </Button>
            <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={importFile} />
          </div>
          <ScenePanel key={current.id ?? 'new'} scene={current} onCreated={showCreated} />
        </div>
      </div>
    </>
  );
}

const sceneActions = (scene, call, removeScene) => [
  { name: 'Duplicate', icon: 'copy', onSelect: () => call('saveScene', { ...scene, id: undefined, name: `${scene.name} copy`.slice(0, 40) }) },
  { name: 'Export', icon: 'upload', onSelect: () => exportScene(scene) },
  { name: 'Delete', icon: 'trash', danger: true, onSelect: () => removeScene(scene) },
];

function ScenePanel({ scene, onCreated }) {
  const { lights, rooms, call } = useHome();
  const { removeScene } = useRemovals();
  // Favorites change from the cards too, so they are not part of the draft.
  const { favorite, ...saved } = scene;
  const { draft, edited, update, reset } = useDraft(saved);
  const [saving, setSaving] = useState(false);
  const [managing, setManaging] = useState(false);
  const [choosingPhoto, setChoosingPhoto] = useState(false);
  const isNew = !scene.id;
  const { look } = draft;
  const setLook = ({ dimming = look.dimming, ...mode }) => {
    const { dimming: _, ...current } = look;
    update({ look: { dimming, ...(Object.keys(mode).length > 0 ? mode : current) } });
  };
  const save = async (changes) => {
    setSaving(true);
    const id = await call('saveScene', { ...draft, favorite, ...changes });
    setSaving(false);
    if (id) reset();
    return id;
  };
  const saveCopy = async (changes) => {
    const id = await save({ ...changes, id: undefined });
    if (id) onCreated(id);
  };
  useUnsaved(edited, draft.name, save, reset);
  const targets = sceneLights(draft, lights);
  const ids = targets.filter(({ online }) => online).map(({ id }) => id);
  const preview = () => call('setLights', ids, { on: true, ...look });
  const includedRooms = draft.roomIds ? rooms.filter(({ id }) => draft.roomIds.includes(id)) : rooms;

  return (
    <aside className="panel scene-panel">
      <div className="scene-cover">
        <img src={photo(draft.photo)} alt="" />
        {!isNew && (
          <button type="button" className="saved" aria-pressed={scene.favorite} onClick={() => call('saveScene', { ...scene, favorite: !scene.favorite })}>
            <Icon name="heart" size={17} filled={scene.favorite} /> {scene.favorite ? 'Saved' : 'Save'}
          </button>
        )}
      </div>
      <div className="scene-panel-body">
        <label className="scene-title">
          <input value={draft.name} maxLength={40} size={Math.max(6, draft.name.length)} aria-label="Scene name" onChange={(event) => update({ name: event.target.value })} />
          <Icon name="pencil" size={17} />
        </label>
        <input className="scene-description" value={draft.description} maxLength={120} placeholder="Add a description" aria-label="Description" onChange={(event) => update({ description: event.target.value })} />
        <Tags names={roomNames(draft, rooms)} limit={3} />

        <h3>Preview</h3>
        <div className="scene-preview">
          <button type="button" aria-label="Change photo" title="Change photo" onClick={() => setChoosingPhoto(!choosingPhoto)}>
            <img src={photo(draft.photo)} alt="" />
          </button>
          <button type="button" className="play-scene" disabled={ids.length === 0} onClick={preview}>
            <i className="play"><Icon name="play" size={22} filled /></i>
            Play Scene
          </button>
        </div>
        {choosingPhoto && <PhotoPicker prefix="scene-" value={draft.photo} onChange={(name) => update({ photo: name })} />}

        <div className="section-header">
          <h3>
            Included Devices <span>({targets.length})</span>
          </h3>
          <button type="button" className="text-link" aria-expanded={managing} onClick={() => setManaging(!managing)}>
            Manage <Icon name="chevron" size={14} />
          </button>
        </div>
        {managing ? (
          <>
            <label className="check">
              <input type="checkbox" checked={draft.roomIds === null} onChange={(event) => update({ roomIds: event.target.checked ? null : rooms.map(({ id }) => id) })} /> Every light
            </label>
            {draft.roomIds && <CheckList label="Rooms" items={rooms} selected={draft.roomIds} onChange={(roomIds) => update({ roomIds })} />}
          </>
        ) : (
          <div className="included">
            {includedRooms.slice(0, 4).map((room) => (
              <div key={room.id}>
                <Icon name="bulb" size={24} />
                <strong>{room.name}</strong>
                <small>{plural(lightsInRoom(lights, room).length, 'light')}</small>
              </div>
            ))}
          </div>
        )}

        <h3>Lighting Settings</h3>
        <div className="scene-sliders">
          <span className="tile tile-warm"><Icon name="sun" size={24} /></span>
          <div>
            <div className="control-text"><span>Brightness</span><span>{look.dimming ?? 100}%</span></div>
            <Slider value={look.dimming ?? 100} label="Scene brightness" onChange={(dimming) => setLook({ dimming })} />
          </div>
          <span className="tile tile-warm"><Icon name="palette" size={24} /></span>
          <div>
            <div className="control-text"><span>Color Mood</span><span>{look.temp ? `${lookName(look)} (${look.temp}K)` : lookName(look)}</span></div>
            <WhiteSlider look={look} kelvin={KELVIN} onChange={(temp) => setLook({ temp })} />
          </div>
        </div>
        <h3>Color Palette</h3>
        <Swatches look={look} options={PALETTE} onChange={setLook} />
      </div>
      <div className="panel-footer">
        {isNew || edited ? (
          <Button variant="glow" disabled={saving} onClick={() => (isNew ? saveCopy() : save())}>
            {isNew ? 'Create Scene' : 'Save Changes'}
          </Button>
        ) : (
          <Button icon="play" variant="glow" disabled={ids.length === 0} onClick={() => call('applyScene', scene.id)}>
            Apply Scene
          </Button>
        )}
        {!isNew && (
          <>
            <Button icon="copy" disabled={saving} onClick={() => saveCopy({ name: edited ? draft.name : `${draft.name} copy`.slice(0, 40) })}>
              Save as New
            </Button>
            <Menu className="square" label="Scene options" trigger={<Icon name="more" size={18} />} items={sceneActions(scene, call, removeScene)} />
          </>
        )}
      </div>
    </aside>
  );
}
