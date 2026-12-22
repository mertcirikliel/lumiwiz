import { useEffect, useState } from 'react';
import { Button, Toggle } from '../components/basics.jsx';
import { CityPicker } from '../components/CityPicker.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { useHome } from '../useHome.js';

export function Settings() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="columns">
        <Agents />
        <General />
      </div>
    </>
  );
}

function SettingRow({ title, note, tone, children }) {
  return (
    <div className="setting">
      <div>
        <strong>{title}</strong>
        {note && <small className={tone}>{note}</small>}
      </div>
      {children}
    </div>
  );
}

function Agents() {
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
    <section className="panel">
      <h2>AI agents</h2>
      <p className="hint">Let an AI on this computer control your lights, rooms, scenes and automations. It can’t change these settings.</p>
      <SettingRow title="Allow AI agents">
        <Toggle checked={agentsAllowed} label="Allow AI agents" onChange={(on) => call('allowAgents', on)} />
      </SettingRow>
      {apps.map((app) => {
        const [note, tone] = describeApp(app, toRestart.includes(app.id), agentsAllowed);
        return (
          <SettingRow key={app.id} title={app.name} note={note} tone={tone}>
            <Button variant={app.connected ? undefined : 'primary'} disabled={!app.found && !app.connected} onClick={() => toggleApp(app)}>
              {app.connected ? 'Disconnect' : 'Connect'}
            </Button>
          </SettingRow>
        );
      })}
      <SettingRow title="Another agent" note={copied ? 'Copied. Paste it into your agent’s chat.' : 'Paste the instructions into its chat. It must be able to run commands on this computer.'} tone={copied ? 'good' : undefined}>
        <Button onClick={async () => setCopied(await call('copyAgentInstructions'))}>Copy instructions</Button>
      </SettingRow>
    </section>
  );
}

function describeApp({ name, found, connected }, needsRestart, allowed) {
  if (needsRestart) return [`Quit ${name} completely and open it again to finish.`];
  if (connected) return allowed ? ['Connected', 'good'] : ['Connected, but AI agents are not allowed', 'bad'];
  return [found ? 'Found on this computer' : 'Not found on this computer'];
}

function General() {
  const { settings, call } = useHome();
  const [openAtLogin, setOpenAtLogin] = useState(false);
  useEffect(() => {
    window.lumiwiz.getOpenAtLogin().then(({ value }) => setOpenAtLogin(Boolean(value)));
  }, []);

  return (
    <section className="panel">
      <h2>General</h2>
      <SettingRow title="Open when you log in" note="Automations run only while Lumiwiz is open or in the menu bar.">
        <Toggle
          checked={openAtLogin}
          label="Open when you log in"
          onChange={async (on) => {
            if (await call('setOpenAtLogin', on)) setOpenAtLogin(on);
          }}
        />
      </SettingRow>
      <div className="setting setting-stacked">
        <strong>Your city</strong>
        <CityPicker value={settings.location} onChange={(location) => call('saveSettings', { location })} />
        <small>Used for sunrise and sunset. It stays on this computer.</small>
      </div>
      <p className="hint">Lumiwiz {__APP_VERSION__} is an unofficial app, not made by WiZ.</p>
    </section>
  );
}
