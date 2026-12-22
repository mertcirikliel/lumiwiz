import { useState } from 'react';
import { Button, Field, Filters, Modal, Select, StatCard, Toggle } from '../components/basics.jsx';
import { Icon } from '../components/Icon.jsx';
import { PageHeader, matches } from '../components/PageHeader.jsx';
import { CheckList, RoomCard, RoomEditor, SceneMenu, lightsInRoom } from '../components/rooms.jsx';
import { useRemovals } from '../dialogs.jsx';
import { plural, summarize } from '../looks.js';
import { useHome } from '../useHome.js';

function GroupCard({ group, icon, roomIds, onEdit }) {
  const { lights, call } = useHome();
  const members = lights.filter(({ roomId }) => roomIds.includes(roomId));
  const target = summarize(members);
  return (
    <div className="group-card">
      <button type="button" className="group-open" disabled={!onEdit} aria-label={`Edit ${group.name}`} onClick={onEdit}>
        <span className="tile">
          <Icon name={icon} size={24} />
        </span>
        <span>
          <strong>{group.name}</strong>
          <small>
            {plural(roomIds.length, 'room')} · {plural(members.length, 'light')}
          </small>
        </span>
      </button>
      <SceneMenu lightIds={target.ids} className="play" label={`Scenes for ${group.name}`} trigger={<Icon name="play" size={16} filled />} />
      <Toggle checked={target.on} disabled={!target.online} label={group.name} onChange={(on) => call('setLights', target.ids, { on })} />
    </div>
  );
}

function GroupEditor({ group, onClose }) {
  const { rooms, call } = useHome();
  const { removeGroup } = useRemovals();
  const [name, setName] = useState(group?.name ?? '');
  const [roomIds, setRoomIds] = useState(group?.roomIds ?? []);
  return (
    <Modal title={group ? 'Edit group' : 'New room group'} onClose={onClose} onSubmit={() => call('saveGroup', { id: group?.id, name, roomIds })} onDelete={group && (() => removeGroup(group))}>
      <Field label="Name">
        <input value={name} maxLength={40} required autoFocus onChange={(event) => setName(event.target.value)} />
      </Field>
      <CheckList items={rooms} selected={roomIds} onChange={setRoomIds} label="Rooms in this group" />
    </Modal>
  );
}

export function Rooms({ go }) {
  const { lights, rooms, groups } = useHome();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('added');
  const [layout, setLayout] = useState('grid');
  const [editor, setEditor] = useState(null);

  const isActive = (room) => summarize(lightsInRoom(lights, room)).on;
  const active = rooms.filter(isActive);
  const favorites = rooms.filter(({ favorite }) => favorite);
  const shown = { all: rooms, active, favorites }[filter].filter(({ name }) => matches(search, name));
  if (sort === 'name') shown.sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader title="Rooms" subtitle="Manage your spaces, lights, and the perfect atmosphere." placeholder="Search rooms..." search={search} onSearch={setSearch} onOpenSettings={() => go('settings')} />
      <div className="stats stats-3">
        <StatCard icon="home" tone="warm" value={rooms.length} label="Total rooms" note="Across your home" />
        <StatCard icon="activity" tone="green" value={active.length} label="Active rooms" note={active.length ? 'Lights are on' : 'All lights are off'} />
        <StatCard icon="bulb" tone="warm" value={lights.length} label="Total lights" note={`${lights.filter(({ online }) => online).length} connected and ready`} />
      </div>
      <div className="toolbar">
        <Filters
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'all', name: 'All Rooms', icon: 'grid' },
            { id: 'active', name: `Active (${active.length})`, dot: 'green' },
            { id: 'favorites', name: `Favorites (${favorites.length})`, icon: 'heart' },
          ]}
        />
        <Button icon="plus" onClick={() => setEditor({ type: 'room' })}>
          Add Room
        </Button>
        <Select label="Sort rooms" value={sort} onChange={setSort} options={[{ value: 'added', name: 'Sort by: Added' }, { value: 'name', name: 'Sort by: Name' }]} />
        <LayoutSwitch value={layout} onChange={setLayout} />
      </div>
      <div className={`room-cards room-cards-${layout}`}>
        {shown.map((room) => (
          <RoomCard key={room.id} room={room} onOpen={() => go('rooms', room.id)} onEdit={() => setEditor({ type: 'room', item: room })} />
        ))}
        {shown.length === 0 && <p className="hint">No rooms to show.</p>}
      </div>
      <section className="panel groups">
        <div className="section-header">
          <h2>Room Groups</h2>
          <p>Control multiple rooms at once.</p>
          <button type="button" className="text-link" onClick={() => setEditor({ type: 'group' })}>
            New group
          </button>
        </div>
        <div className="group-cards">
          {groups.map((group) => (
            <GroupCard key={group.id} group={group} icon="home" roomIds={group.roomIds} onEdit={() => setEditor({ type: 'group', item: group })} />
          ))}
          <GroupCard group={{ name: 'All Rooms' }} icon="layers" roomIds={rooms.map(({ id }) => id)} />
        </div>
      </section>
      {editor?.type === 'room' && <RoomEditor room={editor.item} onClose={() => setEditor(null)} />}
      {editor?.type === 'group' && <GroupEditor group={editor.item} onClose={() => setEditor(null)} />}
    </>
  );
}

export function LayoutSwitch({ value, onChange }) {
  return (
    <div className="layout-switch">
      {['grid', 'list'].map((name) => (
        <button key={name} type="button" aria-label={`Show as ${name}`} aria-pressed={name === value} onClick={() => onChange(name)}>
          <Icon name={name} size={18} />
        </button>
      ))}
    </div>
  );
}
