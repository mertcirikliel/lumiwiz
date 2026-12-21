/** Turns a failure into a sentence that says what to do about it. */
export function explain({ message, code }) {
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
