import { useCallback, useEffect, useState } from 'react';

const api = window.lumiwiz;

function explain({ message, code }) {
  if (code === -32602 || code === -32605) {
    return 'The light refused the command. Its firmware may need a signing key, which Lumiwiz does not support yet.';
  }
  if (code === 'EHOSTUNREACH' || code === 'ENETUNREACH' || code === 'EPERM' || code === 'EACCES') {
    return 'Lumiwiz cannot reach your network. On macOS, check System Settings > Privacy & Security > Local Network.';
  }
  if (code === 'TIMEOUT') {
    return 'The light did not answer. Check that it has power and that local communication is on in the WiZ app.';
  }
  return message;
}

/** Shared state for both windows. The main process owns the lights; this mirrors them. */
export function useLights() {
  const [lights, setLights] = useState(null);
  const [error, setError] = useState(null);
  const [scanning, setScanning] = useState(false);

  const run = useCallback(async (promise) => {
    const result = await promise;
    setError(result.error ? explain(result.error) : null);
    return result;
  }, []);

  useEffect(() => {
    const stopListening = api.onLights(setLights);
    api.list().then(({ value }) => setLights((current) => current ?? value));
    return stopListening;
  }, []);

  const discover = useCallback(async () => {
    setScanning(true);
    const { value } = await run(api.discover());
    if (value?.length === 0) {
      setError('No lights found. Check that the light has power, turn off any VPN, or enter the IP address shown in the WiZ app.');
    }
    setScanning(false);
  }, [run]);

  return {
    lights,
    error,
    scanning,
    dismissError: () => setError(null),
    discover,
    addByIp: (ip) => run(api.addByIp(ip)),
    rename: (id, name) => run(api.rename(id, name)),
    forget: (id) => run(api.forget(id)),
    set: (id, change) => run(api.set(id, change)),
    setAll: (change) => run(Promise.all(lights.map(({ id }) => api.set(id, change))).then((results) => results.find((r) => r.error) ?? {})),
  };
}
