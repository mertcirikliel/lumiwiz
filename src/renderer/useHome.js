import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const api = window.lumiwiz;

function explain({ message, code }) {
  if (code === -32602 || code === -32605) {
    return 'The light refused the command. In the WiZ app, open Settings > Security and turn on local communication and all controls.';
  }
  if (['EHOSTUNREACH', 'ENETUNREACH', 'EPERM', 'EACCES'].includes(code)) {
    return 'Lumiwiz cannot reach your network. On macOS, check System Settings > Privacy & Security > Local Network.';
  }
  if (code === 'TIMEOUT') {
    return 'The light did not answer. Check that it has power and that local communication is on in the WiZ app.';
  }
  return message;
}

const HomeContext = createContext(null);
export const HomeProvider = HomeContext.Provider;
export const useHome = () => useContext(HomeContext);

/** Mirrors the main process, which owns all data. Every action reports its own failure. */
export function useHomeState() {
  const [home, setHome] = useState(null);
  const [error, setError] = useState(null);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    const stopListening = api.onChange(setHome);
    api.snapshot().then(({ value }) => setHome((current) => current ?? value));
    return stopListening;
  }, []);

  /** Calls the main process. Resolves to true when it worked. */
  const call = useCallback(async (method, ...args) => {
    const result = await api[method](...args);
    setError(result.error ? explain(result.error) : null);
    return !result.error;
  }, []);

  const discover = useCallback(async () => {
    setScanning(true);
    const { value, error: failure } = await api.discover();
    setScanning(false);
    if (failure) setError(explain(failure));
    else if (value === 0) setError('No lights found. Check that the light has power, turn off any VPN, or enter the IP address shown in the WiZ app.');
    else setError(null);
  }, []);

  return useMemo(() => home && { ...home, error, scanning, call, discover, setError }, [home, error, scanning, call, discover]);
}
