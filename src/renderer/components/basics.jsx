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

export function StatCard({ icon, value, note, tone }) {
  return (
    <div className="stat">
      <span className="tile">
        <Icon name={icon} size={22} />
      </span>
      <div>
        <strong title={value}>{value}</strong>
        <small className={tone} title={note}>
          {note}
        </small>
      </div>
    </div>
  );
}

export function Heart({ active, onChange, label }) {
  return (
    <button type="button" className="heart" aria-pressed={active} aria-label={`Favorite ${label}`} onClick={() => onChange(!active)}>
      <Icon name="heart" size={20} filled={active} />
    </button>
  );
}

/** Buttons for choosing one of a few options, given as { id, name }. */
export function Choice({ options, value, onChange, label, className = 'pills' }) {
  return (
    <div className={className} role="group" aria-label={label}>
      {options.map(({ id, name }) => (
        <button key={id} type="button" className="pill" aria-pressed={id === value} onClick={() => onChange(id)}>
          {name}
        </button>
      ))}
    </div>
  );
}

/** A button that opens a small menu. Items are { name, icon, onSelect, danger, disabled }, with an id if names can repeat. */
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
          {items.map(({ id, name, icon, onSelect, danger, disabled }) => (
            <button
              key={id ?? name}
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

/** A ref for a dialog that opens over the page as soon as it is drawn. */
export function useModal() {
  const ref = useRef(null);
  useEffect(() => ref.current.showModal(), []);
  return ref;
}

export function Modal({ title, onClose, onSubmit, submitLabel = 'Save', onDelete, children }) {
  const ref = useModal();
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

export function Select({ value, onChange, options, label }) {
  return (
    <span className="select">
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
