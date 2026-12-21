import { useEffect, useState } from 'react';
import { Button, Toggle } from '../components/basics.jsx';
import { useHome } from '../useHome.js';

export function Agents() {
  const { agentsAllowed, call } = useHome();
  const [apps, setApps] = useState([]);
  // Apps read their settings only when they start.
  const [toRestart, setToRestart] = useState([]);
  const [copied, setCopied] = useState(false);

  const load = () => window.lumiwiz.getAgentApps().then(({ value }) => setApps(value ?? []));
  useEffect(() => {
    load();
  }, []);

  const toggleApp = async ({ id, connected }) => {
    const worked = await call(connected ? 'disconnectAgentApp' : 'connectAgentApp', id);
    if (worked) setToRestart([...toRestart, id]);
    load();
  };

  return (
    <>
      <header className="page-header">
        <div>
          <h1>AI Agents</h1>
          <p>Ask your AI to change your lights, or to set everything up for you.</p>
        </div>
      </header>
      <section className="panel settings">
        <div className="row">
          <div>
            <h3>Allow AI agents</h3>
            <p className="hint">They can change and delete lights, rooms, scenes and automations, but not your settings.</p>
          </div>
          <Toggle checked={agentsAllowed} label="Allow AI agents" onChange={(on) => call('allowAgents', on)} />
        </div>
      </section>
      <section className="panel settings">
        <div>
          <h3>Apps on this computer</h3>
          <p className="hint">Connect once, then just ask, for example “make my room cozy”.</p>
        </div>
        {apps.map((app) => (
          <div key={app.id} className="row agent-app">
            <div>
              <h3>{app.name}</h3>
              <p className="hint">{describe(app, toRestart.includes(app.id), agentsAllowed)}</p>
            </div>
            <Button variant={app.connected ? undefined : 'primary'} disabled={!app.found && !app.connected} onClick={() => toggleApp(app)}>
              {app.connected ? 'Disconnect' : 'Connect'}
            </Button>
          </div>
        ))}
      </section>
      <section className="panel settings">
        <div>
          <h3>Any other agent</h3>
          <p className="hint">Copy the instructions and paste them into your agent’s chat. It must be able to run commands on this computer.</p>
        </div>
        <div className="row">
          <Button icon="copy" onClick={async () => setCopied(await call('copyAgentInstructions'))}>
            Copy instructions
          </Button>
          {copied && <span className="dot dot-green">Copied</span>}
        </div>
      </section>
    </>
  );
}

function describe({ name, found, connected }, needsRestart, allowed) {
  if (needsRestart) return `Quit ${name} completely and open it again to finish.`;
  if (connected) return allowed ? 'Connected' : 'Connected, but AI agents are not allowed';
  return found ? 'Not connected' : 'Not found on this computer';
}
