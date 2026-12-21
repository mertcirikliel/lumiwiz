import { useState } from 'react';

export function AddByIp({ onAdd }) {
  const [ip, setIp] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    const { error } = await onAdd(ip.trim());
    setBusy(false);
    if (!error) setIp('');
  };

  return (
    <form className="add-by-ip" onSubmit={submit}>
      <input value={ip} onChange={(event) => setIp(event.target.value)} placeholder="Or enter its IP address" aria-label="IP address" />
      <button type="submit" className="button" disabled={busy || !ip.trim()}>
        {busy ? 'Adding…' : 'Add'}
      </button>
    </form>
  );
}
