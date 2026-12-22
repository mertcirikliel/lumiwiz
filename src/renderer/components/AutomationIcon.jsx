import { Icon } from './Icon.jsx';

const ICONS = ['sun', 'sunset', 'moon', 'calendar', 'briefcase', 'home'];

export function AutomationIcon({ name }) {
  return (
    <span className="tile">
      <Icon name={ICONS.includes(name) ? name : 'clock'} size={22} />
    </span>
  );
}
