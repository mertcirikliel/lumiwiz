import { useState } from 'react';
import { AddLight } from '../components/AddLight.jsx';
import { AutomationIcon } from '../components/AutomationIcon.jsx';
import { Button, Menu, Toggle } from '../components/basics.jsx';
import { Controls } from '../components/Controls.jsx';
import { Icon } from '../components/Icon.jsx';
import { LightRow } from '../components/lights.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { Photo } from '../components/Photo.jsx';
import { RoomEditor, describeRoom, lightsInRoom } from '../components/rooms.jsx';
import { SceneMenu, SceneTile, featured } from '../components/scenes.jsx';
import { plural, summarize } from '../looks.js';
import { useNavigation } from '../navigation.js';
import { describeTrigger } from '../times.js';
import { useHome } from '../useHome.js';

/** One room and its lights. "isOnly" means that there is no list of rooms to go back to. */
export function RoomDetail({ room, isOnly }) {
  const { lights, rooms, scenes, automations, call, change } = useHome();
  const { go } = useNavigation();
  const [open, setOpen] = useState(null);
  const close = () => setOpen(null);

  const members = lightsInRoom(lights, room);
  const target = summarize(members);
  const others = lights.filter(({ roomId }) => roomId !== room.id);
  const roomName = ({ roomId }) => rooms.find(({ id }) => id === roomId)?.name ?? 'No room';
  const related = automations.filter(({ actions }) => actions.some(({ roomId }) => roomId === null || roomId === room.id));
  // Scenes made for this room come first.
  const suited = featured(scenes, scenes.length).sort((a, b) => Boolean(b.roomIds?.includes(room.id)) - Boolean(a.roomIds?.includes(room.id)));

  return (
    <>
      <PageHeader title={room.name} back="All rooms" onBack={isOnly ? undefined : () => go('rooms')}>
        <span className="spacer" />
        {others.length === 0 ? (
          <Button icon="bulb" onClick={() => setOpen('light')}>
            Add light
          </Button>
        ) : (
          <Menu
            className="button"
            label="Add light"
            trigger={<><Icon name="bulb" size={18} /> Add light</>}
            items={[
              { name: 'Find a new light', icon: 'search', onSelect: () => setOpen('light') },
              ...others.map((light) => ({ id: light.id, name: `${light.name} (${roomName(light)})`, icon: light.kind, onSelect: () => call('updateLight', light.id, { roomId: room.id }) })),
            ]}
          />
        )}
        <Button icon="pencil" onClick={() => setOpen('room')}>
          Edit room
        </Button>
        {isOnly && (
          <Button icon="plus" onClick={() => setOpen('new')}>
            Add room
          </Button>
        )}
      </PageHeader>

      {members.length === 0 ? (
        <p className="hint">Add a light to control this room.</p>
      ) : (
        <>
          <div className="columns">
            <section className="panel photo-panel">
              <Photo name={room.photo} dimmed={!target.on} />
              <div className="row">
                <div>
                  <h2>Whole room</h2>
                  <small>{describeRoom(target)}</small>
                </div>
                <Toggle checked={target.on} disabled={!target.online} label="Whole room" onChange={(on) => change(target, { on })} />
              </div>
              <Controls target={target} onChange={(patch) => change(target, patch)} />
            </section>
            <section className="panel">
              <div className="row">
                <h2>Scenes for this room</h2>
                <SceneMenu lights={members} className="text-link" label="More scenes for this room" trigger="More" />
              </div>
              <div className="scene-tiles">
                {suited.slice(0, 4).map((scene) => (
                  <SceneTile key={scene.id} scene={scene} lights={members} lightIds={target.ids} />
                ))}
              </div>
            </section>
          </div>
          <div className="section-header">
            <h2>{plural(members.length, 'light')}</h2>
            <small>Click a light for its color and details</small>
          </div>
          <section className="panel light-list">
            {members.map((light) => (
              <LightRow key={light.id} light={light} />
            ))}
          </section>
        </>
      )}

      {related.length > 0 && (
        <>
          <div className="section-header">
            <h2>Automations here</h2>
            <button type="button" className="text-link" onClick={() => go('automations')}>
              All automations
            </button>
          </div>
          <section className="panel light-list">
            {related.map((automation) => (
              <div key={automation.id} className="light-row">
                <button type="button" className="light-name" onClick={() => go('automations', automation.id)}>
                  <AutomationIcon name={automation.icon} />
                  <span>
                    <strong>{automation.name}</strong>
                    <small>{describeTrigger(automation)}</small>
                  </span>
                </button>
                <span className="spacer" />
                <Toggle checked={automation.enabled} label={automation.name} onChange={(enabled) => call('saveAutomation', { ...automation, enabled })} />
              </div>
            ))}
          </section>
        </>
      )}
      {open === 'light' && <AddLight roomId={room.id} onClose={close} />}
      {open === 'room' && <RoomEditor room={room} onClose={close} onDeleted={() => go('rooms')} />}
      {open === 'new' && <RoomEditor onClose={close} />}
    </>
  );
}
