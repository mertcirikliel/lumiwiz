import { useState } from 'react';
import { Button, Choice, Field, Select } from '../components/basics.jsx';
import { Slider } from '../components/Controls.jsx';
import { Icon } from '../components/Icon.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { useRemovals, useUnsaved } from '../dialogs.jsx';
import { lookName } from '../looks.js';
import { useNavigation } from '../navigation.js';
import { DAY_NAMES, WEEK, describeActions, describeTrigger, formatDate, formatTime } from '../times.js';
import { useDraft } from '../useDraft.js';
import { useHome } from '../useHome.js';

const NEW_ACTION = { roomId: null, set: { temp: 2700, dimming: 70 } };
const BLANK = { name: 'New automation', description: '', trigger: { type: 'time', time: '19:00' }, days: [0, 1, 2, 3, 4, 5, 6], condition: null, actions: [NEW_ACTION] };
const TRIGGERS = [
  { id: 'time', name: 'At a time' },
  { id: 'sunrise', name: 'At sunrise' },
  { id: 'sunset', name: 'At sunset' },
];
const CONDITIONS = [
  { value: 'always', name: 'Always run' },
  { value: 'on', name: 'Only if a light is already on' },
  { value: 'off', name: 'Only if all lights are off' },
];
const WHITES = [2700, 4000, 6500].map((temp) => ({ value: `temp:${temp}`, name: lookName({ temp }), set: { temp } }));

/** What can be edited. Older automations can limit their days twice, which is folded into one choice of days here. */
function editable({ id, name, description, icon, trigger, days, condition, actions }) {
  if (!condition?.days) return { id, name, description, icon, trigger, days, condition, actions };
  return { id, name, description, icon, trigger, days: days.filter((day) => condition.days.includes(day)), condition: null, actions };
}

/** A fitting icon for a new automation. */
function chooseIcon({ type, time }) {
  if (type !== 'time') return 'sunset';
  return time >= '05:00' && time < '18:00' ? 'sun' : 'moon';
}

/** Edits an automation, or makes a new one if none is given. */
export function AutomationEditor({ automation }) {
  const { rooms, scenes, settings, call } = useHome();
  const { go } = useNavigation();
  const { removeAutomation } = useRemovals();
  const { draft, edited, update, reset } = useDraft(editable(automation ?? BLANK));
  const [saving, setSaving] = useState(false);
  const { trigger, days, condition, actions } = draft;

  const setAction = (index, changes) => update({ actions: actions.map((action, i) => (i === index ? { ...action, ...changes } : action)) });
  const setTrigger = (next) => update({ trigger: next });
  const save = async () => {
    setSaving(true);
    const id = await call('saveAutomation', { ...draft, icon: draft.icon ?? chooseIcon(trigger), enabled: automation?.enabled ?? true });
    setSaving(false);
    return id;
  };
  const leave = () => go('automations', null, { discard: true });
  const duplicate = async () => {
    const id = await call('saveAutomation', { ...draft, id: undefined, name: `${draft.name} copy`.slice(0, 40), enabled: false });
    if (id) go('automations', id);
  };
  useUnsaved(edited, draft.name, save, reset);

  return (
    <>
      <PageHeader title={automation ? 'Edit automation' : 'New automation'} back="Back to Automations" onBack={() => go('automations')}>
        <span className="spacer" />
        <Button onClick={leave}>Cancel</Button>
        <Button variant="primary" disabled={saving} onClick={async () => (await save()) && leave()}>
          Save
        </Button>
      </PageHeader>
      <section className="panel automation-form">
        <Field label="Name">
          <input value={draft.name} maxLength={40} onChange={(event) => update({ name: event.target.value })} />
        </Field>

        <h2>When?</h2>
        <div className="form-row">
          <Choice className="segments" label="When" value={trigger.type} options={TRIGGERS} onChange={(type) => setTrigger(type === 'time' ? { type, time: '19:00' } : { type })} />
          {trigger.type === 'time' ? (
            <input type="time" aria-label="Time" value={trigger.time} required onChange={(event) => event.target.value && setTrigger({ type: 'time', time: event.target.value })} />
          ) : settings.location ? (
            <span className="muted">Follows the sun in {settings.location.city?.split(',')[0] ?? 'your area'}</span>
          ) : (
            <button type="button" className="text-link" onClick={() => go('settings')}>
              Choose your city first
            </button>
          )}
        </div>

        <h2>What?</h2>
        {actions.map((action, index) => (
          // Actions have no identity of their own and are only added at the end.
          <ActionRow key={index} action={action} onChange={(changes) => setAction(index, changes)} onRemove={actions.length > 1 ? () => update({ actions: actions.filter((_, i) => i !== index) }) : undefined} />
        ))}
        <div>
          <Button icon="plus" onClick={() => update({ actions: [...actions, NEW_ACTION] })}>
            Add another
          </Button>
        </div>

        <h2>Which days?</h2>
        <div className="days" role="group" aria-label="Days">
          {WEEK.map((day) => (
            <button key={day} type="button" aria-pressed={days.includes(day)} onClick={() => update({ days: days.includes(day) ? days.filter((other) => other !== day) : [...days, day].sort() })}>
              {DAY_NAMES[day]}
            </button>
          ))}
        </div>

        <details open={Boolean(automation?.condition?.lights)}>
          <summary>More options</summary>
          <Select label="Condition" value={condition?.lights ?? 'always'} onChange={(lights) => update({ condition: lights === 'always' ? null : { lights } })} options={CONDITIONS} />
        </details>

        <div className="summary">
          <p>
            {describeTrigger(draft)}: {describeActions(actions, rooms, scenes)}.
          </p>
          {automation && !edited && <RunInfo {...automation} />}
        </div>
        {automation && (
          <div className="form-row">
            <Button disabled={edited || actions.length === 0} title={edited ? 'Save first' : undefined} onClick={() => call('runAutomation', automation.id)}>
              Run now
            </Button>
            <Button disabled={edited} title={edited ? 'Save first' : undefined} onClick={duplicate}>
              Duplicate
            </Button>
            <Button variant="danger" onClick={() => removeAutomation(automation)}>
              Delete
            </Button>
          </div>
        )}
      </section>
    </>
  );
}

function RunInfo({ enabled, nextRun, problem, lastRun }) {
  const at = (time) => `${formatDate(time)}, ${formatTime(time)}`;
  return (
    <>
      <p className={enabled && problem ? 'bad' : 'muted'}>{!enabled ? 'Turned off.' : problem ? `${problem}.` : nextRun && `Next run: ${at(nextRun)}.`}</p>
      {lastRun && (
        <p className={lastRun.problem ? 'bad' : 'muted'}>
          Last run: {at(lastRun.time)}.{lastRun.problem && ` ${lastRun.problem}.`}
        </p>
      )}
    </>
  );
}

const lookValue = (set) => (set.scene ? `scene:${set.scene}` : set.on === false ? 'off' : set.temp ? `temp:${set.temp}` : 'other');

function ActionRow({ action: { roomId, set }, onChange, onRemove }) {
  const { rooms, scenes } = useHome();
  const value = lookValue(set);
  const options = [...scenes.map(({ id, name }) => ({ value: `scene:${id}`, name, set: { scene: id } })), ...WHITES, { value: 'off', name: 'Off', set: { on: false } }];
  // An AI agent can set looks that are not in the list.
  if (!options.some((option) => option.value === value)) options.unshift({ value, name: set.rgb || set.sceneId || set.temp ? lookName(set) : 'On', set });
  const hasBrightness = !set.scene && set.on !== false;

  const chooseLook = (next) => {
    const { set: chosen } = options.find((option) => option.value === next);
    onChange({ set: chosen.temp ? { dimming: set.dimming ?? 70, ...chosen } : chosen });
  };
  return (
    <div className="form-row">
      <Select label="Where" value={roomId ?? ''} onChange={(id) => onChange({ roomId: id || null })} options={[{ value: '', name: 'All lights' }, ...rooms.map(({ id, name }) => ({ value: id, name }))]} />
      <span>{roomId ? 'shows' : 'show'}</span>
      <Select label="Look" value={value} onChange={chooseLook} options={options} />
      {hasBrightness && (
        <span className="action-brightness">
          <Slider value={set.dimming ?? 100} label="Brightness" onChange={(dimming) => onChange({ set: { ...set, dimming } })} />
          <output>{set.dimming ?? 100}%</output>
        </span>
      )}
      {onRemove && (
        <button type="button" className="square" aria-label="Remove" title="Remove" onClick={onRemove}>
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  );
}
