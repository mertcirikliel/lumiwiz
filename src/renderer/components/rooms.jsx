import { useState } from 'react';
import { plural, summarize } from '../looks.js';
import { useNavigation } from '../navigation.js';
import { useRemovals } from '../dialogs.jsx';
import { useHome } from '../useHome.js';
import { Field, Modal, Toggle } from './basics.jsx';
import { BrightnessSlider } from './Controls.jsx';
import { Icon } from './Icon.jsx';
import { Photo } from './Photo.jsx';
import { PhotoPicker } from './PhotoPicker.jsx';

export const lightsInRoom = (lights, room) => lights.filter(({ roomId }) => roomId === room.id);

export function describeRoom({ count, onCount, online, on }) {
  if (count === 0) return 'No lights yet';
  if (!online) return 'Offline';
  if (count === 1) return '1 light';
  return on ? `${onCount} of ${count} lights on` : `${plural(count, 'light')}, all off`;
}

export function RoomCard({ room }) {
  const { lights, change } = useHome();
  const { go } = useNavigation();
  const target = summarize(lightsInRoom(lights, room));
  return (
    <article className="room-card">
      <Photo name={room.photo} dimmed={!target.on} />
      <button type="button" className="room-open" aria-label={`Open ${room.name}`} onClick={() => go('rooms', room.id)} />
      <div className="room-card-text">
        <strong>{room.name}</strong>
        <small>{describeRoom(target)}</small>
      </div>
      <Toggle checked={target.on} disabled={!target.online} label={room.name} onChange={(on) => change(target, { on })} />
      <div className="room-card-slider">
        <Icon name="sun" size={18} />
        <BrightnessSlider target={target} name={room.name} onChange={(patch) => change(target, patch)} />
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
      <PhotoPicker prefix="room-" value={draft.photo} onChange={(name) => update({ photo: name })} />
      {room && lights.length > 0 && <CheckList items={lights} selected={members} onChange={setMembers} label="Lights in this room" />}
      <label className="check">
        <input type="checkbox" checked={draft.favorite} onChange={(event) => update({ favorite: event.target.checked })} /> Show first
      </label>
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

/** Favorites first, and then in the order they were added. */
export const sortRooms = (rooms) => [...rooms].sort((a, b) => b.favorite - a.favorite);
