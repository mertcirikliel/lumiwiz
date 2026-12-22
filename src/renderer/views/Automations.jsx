import { useState } from 'react';
import { AUTOMATION_ICONS, AutomationIcon } from '../components/AutomationIcon.jsx';
import { Button, Select, StatCard, Toggle } from '../components/basics.jsx';
import { Icon } from '../components/Icon.jsx';
import { PageHeader, matches } from '../components/PageHeader.jsx';
import { useDialogs, useRemovals, useUnsaved } from '../dialogs.jsx';
import { lookName, plural } from '../looks.js';
import { photo } from '../photos.js';
import { DAY_NAMES, REPEATS, WEEK, describeTrigger, formatDate, formatTime, repeatName } from '../times.js';
import { useDraft } from '../useDraft.js';
import { useHome } from '../useHome.js';

const BLANK = {
  name: 'New automation',
  description: '',
  icon: 'sun',
  enabled: true,
  trigger: { type: 'time', time: '19:00' },
  days: REPEATS['Every day'],
  condition: null,
  actions: [{ roomId: null, set: { temp: 2700, dimming: 70 } }],
};
const DAY_MS = 86_400_000;

/** What needs the user's attention: a setup that can never work, or a last run that failed. */
const findTrouble = ({ enabled, problem, lastRun }) => (enabled ? (problem ?? lastRun?.problem) : null);

const targetNames = ({ actions }, rooms) => [...new Set(actions.map(({ roomId }) => (roomId ? rooms.find(({ id }) => id === roomId)?.name : 'All Rooms')))];

export function Automations({ go, selectedId }) {
  const { automations, rooms, lights, call } = useHome();
  const { leave } = useDialogs();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('added');
  const [currentId, setCurrentId] = useState(selectedId ?? automations[0]?.id ?? 'new');

  const enabled = automations.filter((automation) => automation.enabled);
  const upcoming = enabled.filter(({ nextRun }) => nextRun && nextRun - Date.now() < DAY_MS).sort((a, b) => a.nextRun - b.nextRun);
  const troubled = automations.filter(findTrouble);
  const offline = lights.some(({ online }) => !online);
  const shown = automations.filter(({ name }) => matches(search, name));
  if (sort === 'name') shown.sort((a, b) => a.name.localeCompare(b.name));
  const open = (id) => id !== (current.id ?? 'new') && leave(() => setCurrentId(id));
  const current = currentId === 'new' ? BLANK : (automations.find(({ id }) => id === currentId) ?? automations[0] ?? BLANK);

  return (
    <>
      <PageHeader title="Automation" subtitle="Set it and enjoy a smarter, more comfortable home." placeholder="Search automations..." search={search} onSearch={setSearch} onOpenSettings={() => go('settings')} />
      <div className="stats stats-3">
        <StatCard icon="gear" tone="warm" value={enabled.length} label="Active automations" note={`${automations.length - enabled.length} disabled`} />
        <StatCard icon="calendar" tone="warm" value={upcoming.length} label="Upcoming triggers" note={upcoming.length ? `Next: ${upcoming[0].name} · ${formatTime(upcoming[0].nextRun)}` : 'None in the next 24 hours'} />
        {troubled.length > 0 ? (
          <StatCard icon="activity" tone="red" value={`${plural(troubled.length, 'automation')} to check`} label={troubled[0].name} note={findTrouble(troubled[0])} dot="red" />
        ) : offline ? (
          <StatCard icon="activity" tone="red" value="A light is offline" label="Automations may miss it" note="Check Devices" dot="red" />
        ) : enabled.length === 0 ? (
          <StatCard icon="activity" value="Nothing scheduled" label="Automations are turned off" note="Turn one on to start" />
        ) : (
          <StatCard icon="activity" tone="green" value="All systems good" label="Automations running smoothly" note="Online" dot="green" />
        )}
      </div>
      <div className="split split-automations">
        <div>
          <div className="toolbar">
            <h2>Automations</h2>
            <Select label="Sort automations" value={sort} onChange={setSort} options={[{ value: 'added', name: 'Sort by: Added' }, { value: 'name', name: 'Sort by: Name' }]} />
            <Button icon="plus" variant="glow" onClick={() => open('new')}>
              Add Automation
            </Button>
          </div>
          <div className="automation-cards">
            {shown.map((automation) => {
              const names = targetNames(automation, rooms);
              const trouble = findTrouble(automation);
              return (
                <article key={automation.id} className="automation-card" aria-current={automation === current}>
                  <button type="button" onClick={() => open(automation.id)}>
                    <AutomationIcon name={automation.icon} size={32} />
                    <span>
                      <strong>{automation.name}</strong>
                      <small>{describeTrigger(automation)}</small>
                      {trouble ? (
                        <small className="dot dot-red trouble" title={trouble}>
                          {trouble}
                        </small>
                      ) : (
                        <span className="tags">
                          {names.slice(0, 3).map((name) => (
                            <span key={name}>{name}</span>
                          ))}
                          {names.length === 0 && <span>No actions</span>}
                        </span>
                      )}
                    </span>
                  </button>
                  <Toggle checked={automation.enabled} label={automation.name} onChange={(on) => call('saveAutomation', { ...automation, enabled: on })} />
                </article>
              );
            })}
          </div>
        </div>
        <AutomationPanel key={current.id ?? 'new'} automation={current} go={go} onCreated={(id) => {
            setCurrentId(id);
            setSearch('');
          }} />
      </div>
    </>
  );
}

const LOOKS = [
  { value: 'temp:2700', name: 'Warm White', set: { temp: 2700 } },
  { value: 'temp:4000', name: 'Neutral White', set: { temp: 4000 } },
  { value: 'temp:6500', name: 'Daylight', set: { temp: 6500 } },
  { value: 'off', name: 'Off', set: { on: false } },
];

function describeAction({ roomId, set }, rooms, scenes) {
  const where = roomId ? `${rooms.find(({ id }) => id === roomId)?.name} lights` : 'All lights';
  if (set.on === false) return `${where} will turn off`;
  if (set.scene) return `${where} will show ${scenes.find(({ id }) => id === set.scene)?.name}`;
  return `${where} will turn on to ${lookName(set)} (${set.dimming}%)`;
}

const CONDITIONS = {
  "It's a weekday": { days: [1, 2, 3, 4, 5] },
  "It's a weekend": { days: [0, 6] },
  'The lights are off': { lights: 'off' },
  'A light is on': { lights: 'on' },
};
const conditionName = ({ days, lights }) => (lights ? (lights === 'on' ? 'A light is on' : 'The lights are off') : days.every((day) => day === 0 || day === 6) ? "It's a weekend" : "It's a weekday");

function DayPicker({ days, onChange }) {
  return (
    <div className="days">
      {WEEK.map((day) => (
        <button key={day} type="button" aria-pressed={days.includes(day)} onClick={() => onChange(days.includes(day) ? days.filter((other) => other !== day) : [...days, day].sort())}>
          {DAY_NAMES[day]}
        </button>
      ))}
    </div>
  );
}

function Step({ number, title, note, children }) {
  return (
    <section className="step">
      <i>{number}</i>
      <h3>{title}</h3>
      <p>{note}</p>
      <div>{children}</div>
    </section>
  );
}

function AutomationPanel({ automation, go, onCreated }) {
  const { rooms, scenes, settings, call } = useHome();
  const { removeAutomation } = useRemovals();
  const { nextRun, problem, lastRun, enabled, ...saved } = automation;
  const { draft, edited, update, reset } = useDraft(saved);
  const [saving, setSaving] = useState(false);
  const isNew = !automation.id;
  const dirty = isNew || edited;
  const { trigger, days, condition, actions } = draft;
  const setAction = (index, changes) => update({ actions: actions.map((action, i) => (i === index ? { ...action, ...changes } : action)) });
  const save = async (changes) => {
    setSaving(true);
    const id = await call('saveAutomation', { ...draft, enabled, ...changes });
    setSaving(false);
    if (id) reset();
    return id;
  };
  const saveCopy = async (changes) => {
    const id = await save({ ...changes, id: undefined });
    if (id) onCreated(id);
  };
  useUnsaved(edited, draft.name, save, reset);

  const lookValue = (set) => (set.scene ? `scene:${set.scene}` : set.on === false ? 'off' : `temp:${set.temp}`);
  const lookOptions = (set) => {
    const options = [...LOOKS, ...scenes.map(({ id, name }) => ({ value: `scene:${id}`, name: `Scene: ${name}`, set: { scene: id } }))];
    const value = lookValue(set);
    return options.some((option) => option.value === value) ? options : [{ value, name: lookName(set), set }, ...options];
  };
  const chooseLook = (index, value) => {
    const { set } = actions[index];
    const chosen = lookOptions(set).find((option) => option.value === value).set;
    setAction(index, { set: chosen.temp ? { ...chosen, dimming: set.dimming ?? 70 } : chosen });
  };

  return (
    <aside className="panel automation-panel">
      <header>
        <button type="button" className="icon-cycle" title="Change icon" aria-label="Change icon" onClick={() => update({ icon: AUTOMATION_ICONS[(AUTOMATION_ICONS.indexOf(draft.icon) + 1) % AUTOMATION_ICONS.length] })}>
          <AutomationIcon name={draft.icon} size={32} />
        </button>
        <div>
          <input className="automation-name" value={draft.name} maxLength={40} aria-label="Automation name" onChange={(event) => update({ name: event.target.value })} />
          <input value={draft.description} maxLength={120} placeholder="Add a description" aria-label="Description" onChange={(event) => update({ description: event.target.value })} />
        </div>
        {!isNew && <Toggle checked={enabled} label="Turned on" onChange={(on) => call('saveAutomation', { ...automation, enabled: on })} />}
        {!isNew && (
          <div className="button-row">
            <Button icon="play" disabled={dirty} onClick={() => call('runAutomation', automation.id)}>
              Preview
            </Button>
            <Button icon="copy" disabled={saving} onClick={() => saveCopy({ enabled: false, name: `${draft.name} copy`.slice(0, 40) })}>
              Duplicate
            </Button>
            <Button icon="trash" variant="danger" onClick={() => removeAutomation(automation)}>
              Delete
            </Button>
          </div>
        )}
      </header>

      <Step number={1} title="Trigger" note="When should this automation run?">
        <div className="step-row">
          <Select
            label="Trigger"
            icon={trigger.type === 'time' ? 'clock' : 'sunset'}
            value={trigger.type}
            onChange={(type) => update({ trigger: type === 'time' ? { type, time: '19:00' } : { type } })}
            options={[{ value: 'time', name: 'At a specific time' }, { value: 'sunset', name: 'At sunset' }, { value: 'sunrise', name: 'At sunrise' }]}
          />
          {trigger.type === 'time' ? (
            <label className="time-field">
              Time <input type="time" value={trigger.time} required onChange={(event) => event.target.value && update({ trigger: { type: 'time', time: event.target.value } })} />
            </label>
          ) : (
            !settings.location && (
              <button type="button" className="text-link" onClick={() => go('settings')}>
                Add your location first
              </button>
            )
          )}
        </div>
      </Step>

      <Step number={2} title={<>Conditions <span>(Optional)</span></>} note="Add conditions to make this automation smarter.">
        {condition && (
          <div className="step-row">
            <span className="tile tile-warm"><Icon name={condition.days ? 'sun' : 'bulb'} size={18} /></span>
            <span>Only if</span>
            <Select label="Condition" value={conditionName(condition)} onChange={(name) => update({ condition: CONDITIONS[name] })} options={Object.keys(CONDITIONS).map((name) => ({ value: name, name }))} />
            {condition.days && <DayPicker days={condition.days} onChange={(chosen) => update({ condition: { days: chosen } })} />}
            <button type="button" className="icon-button" aria-label="Remove condition" onClick={() => update({ condition: null })}>
              <Icon name="close" size={16} />
            </button>
          </div>
        )}
        {!condition && (
          <Button icon="plus" onClick={() => update({ condition: CONDITIONS["It's a weekday"] })}>
            Add Condition
          </Button>
        )}
      </Step>

      <Step number={3} title="Actions" note="What should happen?">
        {actions.map(({ roomId, set }, index) => (
          // Actions have no identity of their own and are only added at the end.
          <div className="step-row" key={index}>
            <span className="tile tile-warm"><Icon name="bulb" size={18} /></span>
            <span>Set lights in</span>
            <Select label="Room" value={roomId ?? ''} onChange={(value) => setAction(index, { roomId: value || null })} options={[{ value: '', name: 'All Rooms' }, ...rooms.map(({ id, name }) => ({ value: id, name }))]} />
            <span>to</span>
            <Select label="Look" value={lookValue(set)} onChange={(value) => chooseLook(index, value)} options={lookOptions(set)} />
            {set.temp && (
              <label className="percent">
                <Icon name="sun" size={18} />
                <input type="number" min={10} max={100} value={set.dimming} aria-label="Brightness" onChange={(event) => setAction(index, { set: { ...set, dimming: Number(event.target.value) } })} />%
              </label>
            )}
            <button type="button" className="icon-button" aria-label="Remove action" onClick={() => update({ actions: actions.filter((_, i) => i !== index) })}>
              <Icon name="close" size={16} />
            </button>
          </div>
        ))}
        <Button icon="plus" onClick={() => update({ actions: [...actions, BLANK.actions[0]] })}>
          Add Action
        </Button>
      </Step>

      <Step number={4} title="Repeat" note="Choose when this automation should run.">
        <div className="step-row">
          <Select label="Repeat" value={repeatName(days)} onChange={(name) => update({ days: REPEATS[name] ?? [1] })} options={[...Object.keys(REPEATS), 'Specific days'].map((name) => ({ value: name, name }))} />
          <DayPicker days={days} onChange={(chosen) => update({ days: chosen })} />
        </div>
      </Step>

      <div className="outcome">
        <img src={photo('auto-sunset')} alt="" />
        <div>
          <strong>Preview Outcome</strong>
          <p>
            {describeTrigger(draft)}: {actions.map((action) => describeAction(action, rooms, scenes)).join(', and ') || 'nothing happens yet'}.
            {!dirty && enabled && nextRun && ` Next: ${formatDate(nextRun)}, ${formatTime(nextRun)}.`}
            {!dirty && lastRun && ` Last run: ${formatDate(lastRun.time)}, ${formatTime(lastRun.time)}${lastRun.problem ? `. ${lastRun.problem}` : ''}.`}
          </p>
        </div>
        {dirty ? (
          <Button variant="glow" disabled={saving} onClick={() => (isNew ? saveCopy() : save())}>
            {isNew ? 'Create' : 'Save'}
          </Button>
        ) : (
          <Button icon="play" variant="glow" disabled={actions.length === 0} onClick={() => call('runAutomation', automation.id)}>
            Test Now
          </Button>
        )}
      </div>
    </aside>
  );
}
