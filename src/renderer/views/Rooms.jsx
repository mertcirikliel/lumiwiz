import { useState } from 'react';
import { AddLight } from '../components/AddLight.jsx';
import { Button, Choice, Field, Menu, Modal, Toggle } from '../components/basics.jsx';
import { BrightnessSlider } from '../components/Controls.jsx';
import { Icon } from '../components/Icon.jsx';
import { LightRow } from '../components/lights.jsx';
import { PageHeader, SearchField, matches } from '../components/PageHeader.jsx';
import { CheckList, RoomCard, RoomEditor, sortRooms } from '../components/rooms.jsx';
import { SceneMenu } from '../components/scenes.jsx';
import { useRemovals } from '../dialogs.jsx';
import { plural, summarize } from '../looks.js';
import { useNavigation } from '../navigation.js';
import { useHome } from '../useHome.js';
import { RoomDetail } from './RoomDetail.jsx';

/** Below this many lights, a search field and filters are more trouble than they save. */
const MANY_LIGHTS = 8;

/** The id is a room's, "all" for every light, or null for all rooms. */
export function Rooms({ id }) {
  const { lights, rooms } = useHome();
  const { go } = useNavigation();
  const room = rooms.find((item) => item.id === id);
  if (room) return <RoomDetail room={room} isOnly={false} />;
  // With one room, a list of rooms would only be in the way.
  if (rooms.length === 1 && lights.every(({ roomId }) => roomId)) return <RoomDetail room={rooms[0]} isOnly />;
  const tabs = (
    <Choice
      className="segments"
      label="View"
      value={id === 'all' ? 'all' : 'rooms'}
      onChange={(view) => go('rooms', view === 'all' ? 'all' : null)}
      options={[{ id: 'rooms', name: 'By room' }, { id: 'all', name: 'All lights' }]}
    />
  );
  return id === 'all' ? <AllLights tabs={tabs} /> : <ByRoom tabs={tabs} />;
}

function ByRoom({ tabs }) {
  const { lights, rooms, groups } = useHome();
  const [open, setOpen] = useState(null);
  const homeless = lights.filter(({ roomId }) => !roomId);
  const close = () => setOpen(null);
  return (
    <>
      <PageHeader title="Rooms">
        {tabs}
        <span className="spacer" />
        <Button icon="bulb" onClick={() => setOpen({ type: 'light' })}>
          Add light
        </Button>
        <Button icon="plus" variant="primary" onClick={() => setOpen({ type: 'room' })}>
          Add room
        </Button>
      </PageHeader>
      <div className="room-cards">
        {sortRooms(rooms).map((room) => (
          <RoomCard key={room.id} room={room} />
        ))}
      </div>
      {rooms.length === 0 && <p className="hint">No rooms yet. Add one, then choose its lights.</p>}

      {homeless.length > 0 && (
        <>
          <div className="section-header">
            <h2>Not in a room</h2>
            <small>Click a light to choose its room</small>
          </div>
          <section className="panel light-list">
            {homeless.map((light) => (
              <LightRow key={light.id} light={light} />
            ))}
          </section>
        </>
      )}

      {rooms.length > 1 && (
        <>
          <div className="section-header">
            <h2>Groups</h2>
            <button type="button" className="text-link" onClick={() => setOpen({ type: 'group' })}>
              New group
            </button>
          </div>
          <div className="group-cards">
            <GroupCard name="Whole home" roomIds={rooms.map(({ id }) => id)} members={lights} />
            {groups.map((group) => (
              <GroupCard key={group.id} name={group.name} roomIds={group.roomIds} members={lights.filter(({ roomId }) => group.roomIds.includes(roomId))} onEdit={() => setOpen({ type: 'group', group })} />
            ))}
          </div>
        </>
      )}
      {open?.type === 'light' && <AddLight onClose={close} />}
      {open?.type === 'room' && <RoomEditor onClose={close} />}
      {open?.type === 'group' && <GroupEditor group={open.group} onClose={close} />}
    </>
  );
}

function GroupCard({ name, roomIds, members, onEdit }) {
  const { change } = useHome();
  const target = summarize(members);
  return (
    <article className="group-card">
      <div>
        <strong>{name}</strong>
        <small>
          {plural(roomIds.length, 'room')}, {plural(members.length, 'light')}
        </small>
      </div>
      <BrightnessSlider target={target} name={name} onChange={(patch) => change(target, patch)} />
      <SceneMenu lights={members} className="square" label={`Scenes for ${name}`} trigger={<Icon name="sparkle" size={18} />} />
      {onEdit && (
        <button type="button" className="square" aria-label={`Edit ${name}`} title="Edit" onClick={onEdit}>
          <Icon name="pencil" size={18} />
        </button>
      )}
      <Toggle checked={target.on} disabled={!target.online} label={name} onChange={(on) => change(target, { on })} />
    </article>
  );
}

function GroupEditor({ group, onClose }) {
  const { rooms, call } = useHome();
  const { removeGroup } = useRemovals();
  const [name, setName] = useState(group?.name ?? '');
  const [roomIds, setRoomIds] = useState(group?.roomIds ?? []);
  return (
    <Modal title={group ? 'Edit group' : 'New group'} onClose={onClose} onSubmit={() => call('saveGroup', { id: group?.id, name, roomIds })} onDelete={group && (() => removeGroup(group))}>
      <Field label="Name">
        <input value={name} maxLength={40} required autoFocus onChange={(event) => setName(event.target.value)} />
      </Field>
      <CheckList items={rooms} selected={roomIds} onChange={setRoomIds} label="Rooms in this group" />
    </Modal>
  );
}

const FILTERS = [
  { id: 'all', name: 'All', test: () => true },
  { id: 'bulbs', name: 'Bulbs and ceiling', test: ({ kind }) => ['bulb', 'ceiling'].includes(kind) },
  { id: 'lamps', name: 'Lamps', test: ({ kind }) => ['desk', 'floor'].includes(kind) },
  { id: 'strips', name: 'Strips', test: ({ kind }) => ['strip', 'string'].includes(kind) },
  { id: 'homeless', name: 'No room', test: ({ roomId }) => !roomId },
  { id: 'offline', name: 'Offline', test: ({ online }) => !online },
];

function AllLights({ tabs }) {
  const { lights, rooms, call } = useHome();
  const [search, setSearch] = useState('');
  const [filterId, setFilterId] = useState('all');
  const [checked, setChecked] = useState([]);
  const [adding, setAdding] = useState(false);

  const isLarge = lights.length >= MANY_LIGHTS;
  // A filter that matches nothing, or everything, is left out.
  const filters = FILTERS.filter(({ id, test }) => id === 'all' || (lights.some(test) && !lights.every(test)));
  const filter = (isLarge && filters.find(({ id }) => id === filterId)) || FILTERS[0];
  const order = sortRooms(rooms).map(({ id }) => id);
  const place = ({ roomId }) => (roomId ? order.indexOf(roomId) : order.length);
  const shown = lights
    .filter((light) => filter.test(light) && (!isLarge || matches(search, light.name, rooms.find(({ id }) => id === light.roomId)?.name)))
    .sort((a, b) => place(a) - place(b));
  const selected = checked.filter((id) => shown.some((light) => light.id === id));
  const isReachable = (id) => lights.some((light) => light.id === id && light.online);
  const setPower = (on) => call('setLights', selected.filter(isReachable), { on });
  const move = (roomId) => selected.forEach((id) => call('updateLight', id, { roomId }));

  return (
    <>
      <PageHeader title="Rooms">
        {tabs}
        <span className="spacer" />
        <Button icon="plus" variant="primary" onClick={() => setAdding(true)}>
          Add light
        </Button>
      </PageHeader>
      {isLarge && (
        <div className="toolbar">
          <SearchField value={search} onChange={setSearch} label="Find a light" />
          <Choice label="Type" value={filter.id} onChange={setFilterId} options={filters.map(({ id, name, test }) => ({ id, name: id === 'offline' || id === 'homeless' ? `${name} (${lights.filter(test).length})` : name }))} />
        </div>
      )}
      {selected.length > 0 && (
        <div className="selection">
          <strong>{selected.length} selected</strong>
          <Button onClick={() => setPower(true)}>Turn on</Button>
          <Button onClick={() => setPower(false)}>Turn off</Button>
          <Menu className="button" label="Move to room" trigger="Move to room" items={[...rooms.map(({ id, name }) => ({ name, onSelect: () => move(id) })), { name: 'No room', onSelect: () => move(null) }]} />
          <span className="spacer" />
          {selected.length < shown.length && <Button onClick={() => setChecked(shown.map(({ id }) => id))}>Select all</Button>}
          <Button onClick={() => setChecked([])}>Clear</Button>
        </div>
      )}
      <section className="panel light-list">
        {shown.map((light) => (
          <LightRow key={light.id} light={light} showRoom selected={selected.includes(light.id)} onSelect={(on) => setChecked(on ? [...selected, light.id] : selected.filter((id) => id !== light.id))} />
        ))}
        {shown.length === 0 && <p className="hint">No light matches. Try another name or type.</p>}
      </section>
      {adding && <AddLight onClose={() => setAdding(false)} />}
    </>
  );
}
