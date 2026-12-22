import { createContext, useContext } from 'react';

/** { go(page, id, { discard }), openLight(id) }. "discard" drops unsaved edits without asking. */
export const NavigationContext = createContext(null);
export const useNavigation = () => useContext(NavigationContext);
