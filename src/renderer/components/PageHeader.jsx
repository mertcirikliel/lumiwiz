import { useHome } from '../useHome.js';
import { Icon } from './Icon.jsx';

export function PageHeader({ title, subtitle, search, onSearch, placeholder, results, onOpenSettings }) {
  const { settings } = useHome();
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      <div className="search">
        <Icon name="search" size={19} />
        <input value={search} placeholder={placeholder} aria-label={placeholder} onChange={(event) => onSearch(event.target.value)} />
        {results && search.trim() && (
          <div className="menu-items search-results">
            {results.length === 0 && <p>Nothing found</p>}
            {results.map(({ key, name, icon, onSelect }) => (
              <button key={key} type="button" onClick={onSelect}>
                <Icon name={icon} size={16} />
                {name}
              </button>
            ))}
          </div>
        )}
      </div>
      <button type="button" className="avatar" aria-label="Settings" onClick={onOpenSettings}>
        {settings.name ? settings.name[0].toUpperCase() : <Icon name="person" size={20} />}
      </button>
    </header>
  );
}

export const matches = (search, ...texts) => texts.some((text) => text?.toLowerCase().includes(search.trim().toLowerCase()));
