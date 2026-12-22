import { sunTimes } from './sun.js';

// A run missed by more than this, for example during sleep, is skipped.
export const LATE_LIMIT_MS = 5 * 60_000;
// Wake up at least this often, so clock and time zone changes are noticed.
const MAX_WAIT_MS = 30 * 60_000;

/** The days an automation runs. A condition about days narrows the days it repeats on. */
export const activeDays = ({ days, condition }) => (condition?.days ? days.filter((day) => condition.days.includes(day)) : days);

/** The next time an automation is due after a moment, or null if it never is. */
export function nextRun(automation, after, location) {
  const { trigger } = automation;
  const days = activeDays(automation);
  for (let offset = 0; offset <= 7; offset += 1) {
    const day = new Date(after.getFullYear(), after.getMonth(), after.getDate() + offset);
    if (!days.includes(day.getDay())) continue;
    const due = dueOn(day, trigger, location);
    if (due && due > after) return due;
  }
  return null;
}

function dueOn(day, trigger, location) {
  if (trigger.type === 'time') {
    const [hours, minutes] = trigger.time.split(':').map(Number);
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes);
  }
  return location ? (sunTimes(day, location)?.[trigger.type] ?? null) : null;
}

/** Runs automations on time using a single timer. Works without any open window. */
export class Scheduler {
  #timer = null;
  #checked;

  constructor({ getAutomations, getLocation, run, onMissed = () => {}, now = () => new Date() }) {
    Object.assign(this, { getAutomations, getLocation, run, onMissed, now });
    this.#checked = now();
  }

  /** Runs what is due, then sleeps until the next one. Call after any change and after waking. */
  tick() {
    const now = this.now();
    const enabled = this.getAutomations().filter(({ enabled }) => enabled);
    for (const automation of enabled) {
      const due = nextRun(automation, this.#checked, this.getLocation());
      if (!due || due > now) continue;
      if (now - due <= LATE_LIMIT_MS) this.run(automation);
      else this.onMissed(automation, due);
    }
    this.#checked = now;

    clearTimeout(this.#timer);
    const upcoming = enabled.map((automation) => nextRun(automation, now, this.getLocation())).filter(Boolean);
    if (upcoming.length === 0) return;
    const wait = Math.min(...upcoming.map((due) => due - now));
    this.#timer = setTimeout(() => this.tick(), Math.min(wait, MAX_WAIT_MS));
  }

  stop() {
    clearTimeout(this.#timer);
  }
}
