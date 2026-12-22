import { useEffect, useRef, useState } from 'react';
import { WIZ_SCENES } from '../../shared/wizScenes.js';
import { Button, Field, Select } from '../components/basics.jsx';
import { Controls } from '../components/Controls.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { Photo } from '../components/Photo.jsx';
import { PhotoPicker } from '../components/PhotoPicker.jsx';
import { useUnsaved } from '../dialogs.jsx';
import { sceneLights } from '../looks.js';
import { useNavigation } from '../navigation.js';
import { useDraft } from '../useDraft.js';
import { useHome } from '../useHome.js';

const BLANK = { name: 'New scene', description: '', photo: 'scene-cozy', favorite: false, roomIds: null, look: { temp: 2700, dimming: 70 } };
const EVERYTHING = { dimming: true, temp: true, color: true };

/** Edits a scene, or makes a new one if none is given. */
export function SceneEditor({ scene }) {
  const { lights, rooms, call } = useHome();
  const { go } = useNavigation();
  const { draft, edited, update, reset } = useDraft(scene ?? BLANK);
  const [saving, setSaving] = useState(false);
  const { look, roomIds } = draft;
  const targets = sceneLights(draft, lights).filter(({ online }) => online);
  const trial = useTrial(look, targets);

  const setLook = ({ dimming = look.dimming, ...mode }) => {
    const { dimming: _, ...current } = look;
    update({ look: { dimming, ...(Object.keys(mode).length > 0 ? mode : current) } });
  };
  const toggleRoom = (id) => {
    trial.stop();
    if (id === null) return update({ roomIds: null });
    const chosen = roomIds?.includes(id) ? roomIds.filter((other) => other !== id) : [...(roomIds ?? []), id];
    return update({ roomIds: chosen.length > 0 ? chosen : null });
  };
  const save = async () => {
    setSaving(true);
    const id = await call('saveScene', draft);
    setSaving(false);
    return id;
  };
  const leave = () => go('scenes', null, { discard: true });
  useUnsaved(edited, draft.name, save, reset);

  return (
    <>
      <PageHeader title={scene ? 'Edit scene' : 'New scene'} back="Back to Scenes" onBack={() => go('scenes')}>
        <span className="spacer" />
        <Button onClick={leave}>Cancel</Button>
        <Button variant="primary" disabled={saving} onClick={async () => (await save()) && leave()}>
          Save
        </Button>
      </PageHeader>
      <div className="columns">
        <section className="panel photo-panel scene-picture">
          <Photo name={draft.photo} />
          <PhotoPicker prefix="scene-" value={draft.photo} onChange={(photo) => update({ photo })} />
          <Field label="Name">
            <input value={draft.name} maxLength={40} onChange={(event) => update({ name: event.target.value })} />
          </Field>
        </section>
        <section className="panel">
          <h2>Light</h2>
          <Controls target={{ online: true, features: EVERYTHING, kelvin: [2200, 6500], look, dimming: look.dimming ?? 100 }} onChange={setLook} />
          <Field label="Or a WiZ effect">
            <Select
              label="WiZ effect"
              value={look.sceneId ?? ''}
              onChange={(id) => setLook(id ? { sceneId: Number(id) } : { temp: 2700 })}
              options={[{ value: '', name: 'None' }, ...WIZ_SCENES.map(({ id, name }) => ({ value: id, name }))]}
            />
          </Field>
          <h2>Where</h2>
          <div className="pills" role="group" aria-label="Where">
            {[{ id: null, name: 'Every light' }, ...rooms].map(({ id, name }) => (
              <button key={id} type="button" className="pill" aria-pressed={id === null ? roomIds === null : Boolean(roomIds?.includes(id))} onClick={() => toggleRoom(id)}>
                {name}
              </button>
            ))}
          </div>
          <div className="row trial">
            <div>
              <strong>Try it on your lights</strong>
              <small>{trial.on ? 'Your lights follow your changes. They go back when you stop or leave.' : 'Your lights go back to how they were when you leave.'}</small>
            </div>
            <Button aria-pressed={trial.on} disabled={targets.length === 0} onClick={trial.on ? trial.stop : trial.start}>
              {trial.on ? 'Stop' : 'Try it'}
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}

const MODES = ['sceneId', 'rgb', 'temp'];

/** What brings a light back to a state it had. */
function restoring(state) {
  if (!state.on) return { on: false };
  const mode = MODES.find((key) => state[key]);
  return { on: true, ...(state.dimming && { dimming: state.dimming }), ...(mode && { [mode]: state[mode] }) };
}

/** Shows a look on real lights while it is edited, and then puts the lights back. */
function useTrial(look, targets) {
  const { call } = useHome();
  const [on, setOn] = useState(false);
  // The lights as they were before, as [id, state], or null while nothing is tried.
  const before = useRef(null);

  const restore = () => {
    for (const [id, state] of before.current ?? []) call('setLights', [id], restoring(state));
    before.current = null;
  };
  useEffect(() => {
    if (on) call('setLights', before.current.map(([id]) => id), { on: true, ...look });
  }, [on, look, call]);
  useEffect(() => {
    window.addEventListener('pagehide', restore);
    return () => {
      window.removeEventListener('pagehide', restore);
      restore();
    };
  }, []);

  return {
    on,
    start: () => {
      before.current = targets.map(({ id, state }) => [id, state]);
      setOn(true);
    },
    stop: () => {
      restore();
      setOn(false);
    },
  };
}
