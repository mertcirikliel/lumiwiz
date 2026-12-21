const REFUSED = [-32602, -32605];
const NETWORK = ['EHOSTUNREACH', 'ENETUNREACH', 'EPERM', 'EACCES'];

/** Turns a failure into a sentence that says what to do about it. */
export function explain({ message, code }) {
  if (REFUSED.includes(code)) {
    return 'The light refused the command. In the WiZ app, open Settings > Security and turn on local communication and all controls.';
  }
  if (NETWORK.includes(code)) {
    return 'Lumiwiz cannot reach your network. On macOS, check System Settings > Privacy & Security > Local Network.';
  }
  if (code === 'TIMEOUT') {
    return 'The light did not answer. Check that it has power and that local communication is on in the WiZ app.';
  }
  return message;
}

/** A failure with one of the codes that agents can rely on. The guide lists them. */
export class AgentError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** Describes any failure to an agent as { code, message }. */
export function describeFailure(error) {
  if (error instanceof AgentError) return { code: error.code, message: error.message };
  const { code } = error;
  const known = REFUSED.includes(code) ? 'LIGHT_REFUSED' : code === 'TIMEOUT' ? 'LIGHT_NO_REPLY' : NETWORK.includes(code) ? 'NETWORK_BLOCKED' : 'INVALID_REQUEST';
  return { code: known, message: explain(error) };
}
