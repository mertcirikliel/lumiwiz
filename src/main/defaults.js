const scene = (id, name, description, look, favorite = false) => ({
  id,
  name,
  description,
  photo: `scene-${id}`,
  favorite,
  custom: false,
  roomIds: null,
  look,
});

const automation = (id, name, description, icon, trigger, days, set, condition = null) => ({
  id,
  name,
  description,
  icon,
  enabled: false,
  trigger,
  days,
  condition,
  actions: [{ roomId: null, set }],
});

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const WEEKDAYS = [1, 2, 3, 4, 5];

/** What a new installation starts with. The sample automations are off until the user turns them on. */
export const DEFAULTS = {
  lights: [],
  // Lights the user removed. Automatic scans leave them out, and a search the user starts restores them.
  removedLights: [],
  rooms: [],
  groups: [],
  firstRoomAdded: false,
  settings: { name: '', location: null },
  agentsAllowed: false,
  // The last run of each automation by id, as { time, problem }.
  lastRuns: {},
  scenes: [
    scene('cozy', 'Cozy Night', 'Warm & relaxing', { temp: 2700, dimming: 70 }, true),
    scene('focus', 'Focus', 'Bright & clear', { temp: 5000, dimming: 100 }),
    scene('movie', 'Movie Time', 'Cinema vibes', { rgb: [110, 40, 255], dimming: 30 }),
    scene('sunset', 'Sunset', 'Golden hour at home', { rgb: [255, 96, 32], dimming: 60 }),
    scene('reading', 'Reading', 'Soft & comfortable', { temp: 3000, dimming: 80 }, true),
    scene('party', 'Party', 'Colorful & fun', { sceneId: 4, dimming: 100 }),
    scene('deepwork', 'Deep Work', 'Focused productivity', { rgb: [60, 220, 90], dimming: 70 }),
    scene('wakeup', 'Wake Up', 'Energizing start', { temp: 4000, dimming: 90 }),
  ],
  automations: [
    automation('good-morning', 'Good Morning', 'Gently wake up with warm, natural light', 'sun', { type: 'time', time: '07:00' }, WEEKDAYS, { temp: 2700, dimming: 80 }, { days: WEEKDAYS }),
    automation('bedtime', 'Bedtime', 'Wind down and turn everything off', 'moon', { type: 'time', time: '22:00' }, EVERY_DAY, { on: false }),
    automation('sunset-lights', 'Sunset Lights', 'Light up as the sun goes down', 'sunset', { type: 'sunset' }, EVERY_DAY, { temp: 2700, dimming: 70 }),
    automation('weekend-wake-up', 'Weekend Wake Up', 'A later, softer start', 'calendar', { type: 'time', time: '08:30' }, [0, 6], { temp: 2700, dimming: 60 }),
    automation('work-focus', 'Work Focus', 'Bright light for a clear head', 'briefcase', { type: 'time', time: '09:00' }, WEEKDAYS, { temp: 5000, dimming: 100 }),
  ],
};
