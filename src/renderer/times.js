import { describeLook } from './looks.js';

// The interface is in English, but uses the computer's 12 or 24 hour clock.
const { hour12 } = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions();
const clock = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hourCycle: hour12 ? 'h12' : 'h23' });
const date = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEK = [1, 2, 3, 4, 5, 6, 0];
export const REPEATS = {
  'Every day': [0, 1, 2, 3, 4, 5, 6],
  Weekdays: [1, 2, 3, 4, 5],
  Weekends: [0, 6],
};

export const formatTime = (value) => clock.format(value);
export const formatDate = (value) => date.format(value);

export function formatClock(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return formatTime(new Date(2000, 0, 1, hours, minutes));
}

export const repeatName = (days) => Object.keys(REPEATS).find((name) => String(REPEATS[name]) === String(days)) ?? 'Specific days';

export function describeTrigger({ trigger, days }) {
  const name = repeatName(days);
  const when = trigger.type === 'time' ? `at ${formatClock(trigger.time)}` : `at ${trigger.type}`;
  const which = name === 'Specific days' ? WEEK.filter((day) => days.includes(day)).map((day) => DAY_NAMES[day]).join(', ') || 'Never' : name;
  return `${which} ${when}`;
}

/** What needs the user's attention: a setup that can never work, or a last run that failed. */
export const findTrouble = ({ enabled, problem, lastRun }) => (enabled ? (problem ?? lastRun?.problem) : null);

function describeAction({ roomId, set }, rooms, scenes) {
  const room = roomId && (rooms.find(({ id }) => id === roomId)?.name ?? 'A deleted room');
  const verb = (word) => (room ? `${room} ${word}s` : `All lights ${word}`);
  if (set.scene) return `${verb('show')} ${scenes.find(({ id }) => id === set.scene)?.name ?? 'a deleted scene'}`;
  if (set.on === false) return `${verb('turn')} off`;
  const look = describeLook(set);
  return `${verb('turn')} ${look[0].toLowerCase()}${look.slice(1)}`;
}

/** What an automation does, e.g. "All lights turn warm white, 80%". */
export const describeActions = (actions, rooms, scenes) => actions.map((action) => describeAction(action, rooms, scenes)).join(', then ') || 'Nothing yet';
