import { useEffect, useState } from 'react';
import { useHome } from '../useHome.js';
import { Button, Field, Modal } from './basics.jsx';

/** Finds lights automatically, or adds one by IP address. New lights go into the room, if one is given. */
export function AddLight({ roomId = null, onClose }) {
  const { call, discover, scanning, lights } = useHome();
  const [ip, setIp] = useState('');
  const [before] = useState(() => lights.map(({ id }) => id));
  const added = lights.filter(({ id }) => !before.includes(id));

  useEffect(() => {
    // A light that was removed earlier comes back with its own room.
    for (const light of roomId ? added : []) if (!light.roomId) call('updateLight', light.id, { roomId });
  });

  return (
    <Modal title="Add a light" submitLabel="Add" onClose={onClose} onSubmit={() => call('addByIp', ip.trim())}>
      <p className="hint">Set the light up in the WiZ app first. It must be on the same home network as this computer.</p>
      <Button icon="search" disabled={scanning} onClick={discover}>
        {scanning ? 'Searching…' : 'Search the network'}
      </Button>
      <p className="hint">{added.length > 0 ? `Added: ${added.map(({ name }) => name).join(', ')}` : lights.length > 0 ? `No new lights. You have ${lights.length}.` : 'No lights yet.'}</p>
      <Field label="Or enter its IP address">
        <input value={ip} placeholder="192.168.1.20" required onChange={(event) => setIp(event.target.value)} />
      </Field>
    </Modal>
  );
}
