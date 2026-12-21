import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';

export function Toggle({ checked, onChange, label, disabled }) {
  return (
    <button type="button" role="switch" className="toggle" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

export function Button({ icon, variant, children, ...props }) {
  return (
    <button type="button" className={variant ? `button button-${variant}` : 'button'} {...props}>
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  );
}

export function StatCard({ icon, tone = 'plain', value, label, note, dot, aside }) {
  return (
    <div className="stat">
      <span className={`tile tile-${tone}`}>
        <Icon name={icon} size={26} />
      </span>
      <div>
        <strong>{value}</strong>
        <span>{label}</span>
        <small className={dot ? `dot dot-${dot}` : undefined}>{note}</small>
      </div>
      {aside && <span className="stat-aside">{aside}</span>}
    </div>
  );
}

export function Heart({ active, onChange, label }) {
  return (
    <button type="button" className="heart" aria-pressed={active} aria-label={`Favorite ${label}`} onClick={() => onChange(!active)}>
      <Icon name="heart" size={22} filled={active} />
    </button>
  );
}

/** Pill buttons that filter a list. */
export function Filters({ options, value, onChange }) {
  return (
    <div className="filters">
      {options.map(({ id, name, icon, dot }) => (
        <button key={id} type="button" className="pill" aria-pressed={id === value} onClick={() => onChange(id)}>
          {icon && <Icon name={icon} size={17} />}
          <span className={dot ? `dot dot-${dot}` : undefined}>{name}</span>
        </button>
      ))}
    </div>
  );
}

/** A button that opens a small menu. Items are { name, icon, onSelect, danger, disabled }. */
export function Menu({ trigger, label, className = 'icon-button', items }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (event.type === 'keydown' ? event.key === 'Escape' : !ref.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div className="menu" ref={ref}>
      <button type="button" className={className} aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        {trigger}
      </button>
      {open && (
        <div className="menu-items" role="menu">
          {items.map(({ name, icon, onSelect, danger, disabled }) => (
            <button
              key={name}
              type="button"
              role="menuitem"
              className={danger ? 'danger' : undefined}
              disabled={disabled}
              onClick={() => {
                setOpen(false);
                onSelect();
              }}
            >
              {icon && <Icon name={icon} size={16} />}
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Modal({ title, onClose, onSubmit, submitLabel = 'Save', onDelete, children }) {
  const ref = useRef(null);
  useEffect(() => ref.current.showModal(), []);
  return (
    <dialog ref={ref} className="modal" onClose={onClose}>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (await onSubmit()) onClose();
        }}
      >
        <h2>{title}</h2>
        {children}
        <div className="modal-actions">
          {onDelete && (
            <Button variant="danger" icon="trash" onClick={async () => (await onDelete()) && onClose()}>
              Delete
            </Button>
          )}
          <Button onClick={onClose}>Cancel</Button>
          <button type="submit" className="button button-primary">
            {submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Select({ value, onChange, options, label, icon }) {
  return (
    <span className="select">
      {icon && <Icon name={icon} size={18} />}
      <select value={value} aria-label={label} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.name}
          </option>
        ))}
      </select>
      <Icon name="chevron" size={16} />
    </span>
  );
}
