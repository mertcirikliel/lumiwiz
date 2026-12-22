import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Button, useModal } from './components/basics.jsx';
import { useHome } from './useHome.js';

const DialogContext = createContext(null);
export const useDialogs = () => useContext(DialogContext);

/** Asks the user before something is lost: deleted items, or edits that were not saved. */
export function DialogProvider({ children }) {
  const [question, setQuestion] = useState(null);
  // The open editor's unsaved edits as { name, save, discard }, or null.
  const unsaved = useRef(null);

  const ask = useCallback((content) => new Promise((resolve) => setQuestion({ ...content, resolve })), []);

  /** Resolves to true if the user agrees. */
  const confirm = useCallback(
    async (title, text, action) =>
      (await ask({ title, text, choices: [{ id: 'cancel', name: 'Cancel' }, { id: 'confirm', name: action, variant: 'danger' }] })) === 'confirm',
    [ask],
  );

  /** Does something that closes the open editor, after asking what to do with unsaved edits, unless told to drop them. */
  const leave = useCallback(
    async (action, { discard: dropEdits = false } = {}) => {
      if (unsaved.current && !dropEdits) {
        const { name, save, discard } = unsaved.current;
        const choice = await ask({
          title: `Save changes to “${name}”?`,
          text: 'Your changes will be lost if you don’t save them.',
          choices: [{ id: 'cancel', name: 'Keep Editing' }, { id: 'discard', name: 'Don’t Save', variant: 'danger' }, { id: 'save', name: 'Save', variant: 'primary' }],
        });
        if (choice === 'cancel' || (choice === 'save' && !(await save()))) return;
        if (choice === 'discard') discard();
      }
      action();
    },
    [ask],
  );

  useEffect(() => {
    // The main process shows the question when the window closes.
    const onClose = (event) => unsaved.current && event.preventDefault();
    window.addEventListener('beforeunload', onClose);
    return () => window.removeEventListener('beforeunload', onClose);
  }, []);

  const value = useMemo(() => ({ confirm, leave, unsaved }), [confirm, leave]);
  const answer = (choice) => {
    setQuestion(null);
    question.resolve(choice);
  };
  return (
    <DialogContext.Provider value={value}>
      {children}
      {question && <Question {...question} onAnswer={answer} />}
    </DialogContext.Provider>
  );
}

function Question({ title, text, choices, onAnswer }) {
  // Focus starts on the first choice, which is always the safe one.
  const ref = useModal();
  return (
    <dialog
      ref={ref}
      className="modal question"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onAnswer('cancel');
      }}
    >
      <h2>{title}</h2>
      <p>{text}</p>
      <div className="modal-actions">
        {choices.map(({ id, name, variant }) => (
          <Button key={id} variant={variant} onClick={() => onAnswer(id)}>
            {name}
          </Button>
        ))}
      </div>
    </dialog>
  );
}

/** Makes "leave" ask first while an editor has unsaved edits. "save" resolves to a falsy value if it failed. */
export function useUnsaved(edited, name, save, discard) {
  const { unsaved } = useDialogs();
  useEffect(() => {
    unsaved.current = edited ? { name, save, discard } : null;
    return () => {
      unsaved.current = null;
    };
  });
}

/** Deletes items after asking. Each function resolves to false if the user changed their mind. */
export function useRemovals() {
  const { automations, call } = useHome();
  const { confirm } = useDialogs();

  const describeUse = (isUsed) => {
    const names = automations.filter(({ actions }) => actions.some(isUsed)).map(({ name }) => `“${name}”`);
    if (names.length === 0) return '';
    return ` ${names.join(', ')} ${names.length === 1 ? 'uses' : 'use'} it. Those actions will be removed, and an automation left without actions is turned off.`;
  };
  const remove = async (method, { id, name }, text, action = 'Delete') => (await confirm(`${action} “${name}”?`, text, action)) && call(method, id);

  return {
    removeScene: (scene) => remove('deleteScene', scene, `This can’t be undone.${describeUse(({ set }) => set.scene === scene.id)}`),
    removeAutomation: (automation) => remove('deleteAutomation', automation, 'This can’t be undone.'),
    removeRoom: (room) => remove('deleteRoom', room, `This can’t be undone. Its lights stay in Lumiwiz without a room.${describeUse(({ roomId }) => roomId === room.id)}`),
    removeGroup: (group) => remove('deleteGroup', group, 'This can’t be undone. Its rooms and lights stay.'),
    removeLight: (light) => remove('forgetLight', light, 'It leaves Lumiwiz until you add it again. Its name and room are remembered.', 'Remove'),
  };
}
