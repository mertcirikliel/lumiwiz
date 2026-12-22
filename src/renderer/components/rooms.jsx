import { useState } from 'react';
import { isSceneActive, plural, summarize } from '../looks.js';
import { photo } from '../photos.js';
import { useRemovals } from '../dialogs.jsx';
import { useHome } from '../useHome.js';
import { Field, Heart, Menu, Modal, Toggle } from './basics.jsx';
import { Slider } from './Controls.jsx';
import { GlowBulb, Icon } from './Icon.jsx';
import { PhotoPicker } from './PhotoPicker.jsx';

export const lightsInRoom = (lights, room) => lights.filter(({ roomId }) => roomId === room.id);

/** A menu that applies one of the user's scenes to the given lights. */
export function SceneMenu({ lightIds, trigger, className, label }) {
  const { scenes, lights, call } = useHome();
  const targets = lights.filter(({ id }) => lightIds.includes(id));
  return (
    <Menu
      {...{ trigger, className, label }}
      items={scenes.map((scene) => ({
        name: scene.name,
        icon: isSceneActive(scene, targets) ? 'sparkle' : 'play',
        disabled: lightIds.length === 0,
        onSelect: () => call('applyScene', scene.id, lightIds),
      }))}
    />
  );
}

/** The small room card on Home. */
export function RoomTile({ room, onOpen }) {
  const { lights, call } = useHome();
  const target = summarize(lightsInRoom(lights, room));
  return (
    <article className="room-tile" style={{ '--tint': target.on ? target.color : 'transparent' }}>
      <button type="button" className="room-tile-open" aria-label={`Open ${room.name}`} onClick={onOpen}>
        <img src={photo(room.photo)} alt="" />
      </button>
      <div className="room-tile-body">
        <GlowBulb color={target.color} on={target.on} size={20} />
        <div>
          <strong>{room.name}</strong>
          <span>{plural(target.count, 'light')}</span>
          <small>
            <Icon name="sun" size={12} /> {target.on ? `${target.dimming}% · ${target.label}` : target.online ? 'Off' : target.count ? 'Offline' : 'No lights yet'}
          </small>
        </div>
        <Toggle checked={target.on} disabled={!target.online} label={room.name} onChange={(on) => call('setLights', target.ids, { on })} />
      </div>
    </article>
  );
}

/** The large room card on the Rooms page. */
export function RoomCard({ room, onOpen, onEdit }) {
  const { lights, call } = useHome();
  const target = summarize(lightsInRoom(lights, room));
  return (
    <article className="room-card" data-on={target.on}>
      <button type="button" className="room-photo" aria-label={`Open ${room.name}`} onClick={onOpen}>
        <img src={photo(room.photo)} alt="" />
      </button>
      <Heart active={room.favorite} label={room.name} onChange={(favorite) => call('saveRoom', { ...room, favorite })} />
      <div className="room-card-body">
        <div className="row">
          <h3>{room.name}</h3>
          <Toggle checked={target.on} disabled={!target.online} label={room.name} onChange={(on) => call('setLights', target.ids, { on })} />
        </div>
        <p className="room-facts">
          <GlowBulb color={target.color} on={target.on} size={12} /> {plural(target.count, 'light')} · <Icon name="sun" size={15} /> {target.on ? `${target.dimming}%` : 'Off'} ·{' '}
          <i className="color-dot" style={{ '--color': target.color }} /> {target.label}
        </p>
        <Slider value={target.dimming} label={`${room.name} brightness`} track={target.on ? `linear-gradient(90deg, ${target.color}, color-mix(in srgb, ${target.color} 55%, #fff)) 0 / var(--fill) 100% no-repeat #30343f` : '#30343f'} disabled={!target.on} onChange={(dimming) => call('setLights', target.ids, { dimming })} />
        <div className="card-actions">
          <SceneMenu lightIds={target.ids} className="card-action" label={`Scenes for ${room.name}`} trigger={<><Icon name="circlePlay" size={20} /> Scene</>} />
          <button type="button" className="card-action" onClick={onEdit}>
            <Icon name="pencil" size={18} /> Edit
          </button>
          <button type="button" className="card-action" onClick={onOpen}>
            <Icon name="more" size={18} /> More
          </button>
        </div>
      </div>
    </article>
  );
}

export function RoomEditor({ room, onClose, onDeleted }) {
  const { lights, call } = useHome();
  const { removeRoom } = useRemovals();
  const [draft, setDraft] = useState(room ?? { name: '', description: '', photo: 'room-living', favorite: false });
  const update = (changes) => setDraft({ ...draft, ...changes });
  const [members, setMembers] = useState(() => (room ? lightsInRoom(lights, room).map(({ id }) => id) : []));

  const save = async () => {
    if (!(await call('saveRoom', draft))) return false;
    if (!room) return true;
    const changed = lights.filter((light) => members.includes(light.id) !== (light.roomId === room.id));
    const results = await Promise.all(changed.map((light) => call('updateLight', light.id, { roomId: members.includes(light.id) ? room.id : null })));
    return results.every(Boolean);
  };

  return (
    <Modal
      title={room ? 'Edit room' : 'Add a room'}
      onClose={onClose}
      onSubmit={save}
      onDelete={
        room &&
        (async () => {
          const deleted = await removeRoom(room);
          if (deleted) onDeleted?.();
          return deleted;
        })
      }
    >
      <Field label="Name">
        <input value={draft.name} maxLength={40} required autoFocus onChange={(event) => update({ name: event.target.value })} />
      </Field>
      <Field label="Description">
        <input value={draft.description} maxLength={120} onChange={(event) => update({ description: event.target.value })} />
      </Field>
      <PhotoPicker prefix="room-" value={draft.photo} onChange={(name) => update({ photo: name })} />
      {room && lights.length > 0 && (
        <CheckList items={lights} selected={members} onChange={setMembers} label="Lights in this room" />
      )}
    </Modal>
  );
}

export function CheckList({ items, selected, onChange, label }) {
  return (
    <fieldset className="check-list">
      <legend>{label}</legend>
      {items.map(({ id, name }) => (
        <label key={id}>
          <input type="checkbox" checked={selected.includes(id)} onChange={(event) => onChange(event.target.checked ? [...selected, id] : selected.filter((other) => other !== id))} />
          {name}
        </label>
      ))}
    </fieldset>
  );
}
