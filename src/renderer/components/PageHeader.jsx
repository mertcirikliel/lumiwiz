import { Icon } from './Icon.jsx';

/** The page title, with its buttons as children. */
export function PageHeader({ title, back, onBack, children }) {
  return (
    <header className="page-header">
      {onBack && (
        <button type="button" className="square" aria-label={back} title={back} onClick={onBack}>
          <Icon name="back" />
        </button>
      )}
      <h1>{title}</h1>
      {children}
    </header>
  );
}

export function SearchField({ value, onChange, label, children }) {
  return (
    <div className="search" onKeyDown={(event) => event.key === 'Escape' && onChange('')}>
      <Icon name="search" size={19} />
      <input value={value} placeholder={label} aria-label={label} onChange={(event) => onChange(event.target.value)} />
      {children}
    </div>
  );
}

export const matches = (search, ...texts) => texts.some((text) => text?.toLowerCase().includes(search.trim().toLowerCase()));
