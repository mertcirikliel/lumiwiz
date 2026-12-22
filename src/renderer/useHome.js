import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { explain } from '../shared/errors.js';

const api = window.lumiwiz;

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

  /** Calls the main process. Resolves to what it returned, or true if that was nothing, and to false if it failed. */
  const call = useCallback(async (method, ...args) => {
    const result = await api[method](...args);
    setError(result.error ? explain(result.error) : null);
    return result.error ? false : (result.value ?? true);
  }, []);

  /** Changes lights summarized as one. A new look leaves lights that are off alone, unless all of them are off. */
  const change = useCallback((target, patch) => call('setLights', target.on && patch.on === undefined ? target.onIds : target.ids, patch), [call]);

  const discover = useCallback(async () => {
    setScanning(true);
    const { value, error: failure } = await api.discover();
    setScanning(false);
    if (failure) setError(explain(failure));
    else if (value === 0) setError('No lights found. Check that the light has power, turn off any VPN, or enter the IP address shown in the WiZ app.');
    else setError(null);
  }, []);

  return useMemo(() => home && { ...home, error, scanning, call, change, discover, setError }, [home, error, scanning, call, change, discover]);
}
