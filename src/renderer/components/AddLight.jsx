import { useState } from 'react';
import { useHome } from '../useHome.js';
import { Button, Field, Modal } from './basics.jsx';

/** Finds lights automatically, or adds one by IP address. */
export function AddLight({ onClose }) {
  const { call, discover, scanning, lights } = useHome();
  const [ip, setIp] = useState('');
  return (
    <Modal title="Add a light" submitLabel="Add" onClose={onClose} onSubmit={() => call('addByIp', ip.trim())}>
      <p className="hint">Set the light up in the WiZ app first. It must be on the same home network as this computer.</p>
      <Button icon="search" disabled={scanning} onClick={discover}>
        {scanning ? 'Searching…' : 'Search the network'}
      </Button>
      <p className="hint">{lights.length === 0 ? 'No lights yet.' : `${lights.length} found: ${lights.map(({ name }) => name).join(', ')}`}</p>
      <Field label="Or enter its IP address">
        <input value={ip} placeholder="192.168.1.20" required onChange={(event) => setIp(event.target.value)} />
      </Field>
    </Modal>
  );
}
