import { Icon } from './Icon.jsx';

const TONES = { sun: 'gold', sunset: 'orange', moon: 'blue', calendar: 'blue', briefcase: 'blue', home: 'warm' };
export const AUTOMATION_ICONS = Object.keys(TONES);

export function AutomationIcon({ name, size = 28 }) {
  return (
    <span className={`tile tile-${TONES[name] ?? 'gold'}`}>
      <Icon name={name in TONES ? name : 'sun'} size={size} />
    </span>
  );
}
