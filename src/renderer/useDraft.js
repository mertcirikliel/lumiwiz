import { useEffect, useRef, useState } from 'react';

/**
 * An editable copy of a saved item. If the item changes elsewhere, for example through an AI agent,
 * a copy without edits follows it, and a copy with edits is kept.
 */
export function useDraft(saved) {
  const version = JSON.stringify(saved);
  const [state, setState] = useState({ version, draft: saved });
  let { draft } = state;
  if (state.version !== version) {
    if (JSON.stringify(draft) === state.version) draft = saved;
    setState({ version, draft });
  }

  const latest = useRef(saved);
  useEffect(() => {
    latest.current = saved;
  });

  return {
    draft,
    edited: JSON.stringify(draft) !== version,
    update: (changes) => setState((current) => ({ ...current, draft: { ...current.draft, ...changes } })),
    /** Drops the edits. Call after saving, because saving can tidy up what was typed. */
    reset: () => setState({ version: JSON.stringify(latest.current), draft: latest.current }),
  };
}
