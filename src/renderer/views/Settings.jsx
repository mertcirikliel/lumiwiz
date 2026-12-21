import { useEffect, useState } from 'react';
import { Button, Field, Toggle } from '../components/basics.jsx';
import { useHome } from '../useHome.js';

export function Settings() {
  const { settings, call } = useHome();
  const [name, setName] = useState(settings.name);
  const [latitude, setLatitude] = useState(settings.location?.latitude ?? '');
  const [longitude, setLongitude] = useState(settings.location?.longitude ?? '');
  const [openAtLogin, setOpenAtLogin] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    window.lumiwiz.getOpenAtLogin().then(({ value }) => setOpenAtLogin(Boolean(value)));
  }, []);

  const save = async (event) => {
    event.preventDefault();
    const hasLocation = latitude !== '' || longitude !== '';
    const location = hasLocation ? { latitude: parseFloat(latitude), longitude: parseFloat(longitude) } : null;
    setSaved(await call('saveSettings', { name, location }));
  };

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Settings</h1>
          <p>Stored only on this computer. Lumiwiz is an unofficial app, not made by WiZ.</p>
        </div>
      </header>
      <form className="panel settings" onSubmit={save} onChange={() => setSaved(false)}>
        <Field label="Your name">
          <input value={name} maxLength={40} onChange={(event) => setName(event.target.value)} />
        </Field>
        <h3>Location</h3>
        <p className="hint">Used only to work out sunrise and sunset. You can copy both numbers from any maps app.</p>
        <div className="field-row">
          <Field label="Latitude">
            <input value={latitude} placeholder="41.01" inputMode="decimal" onChange={(event) => setLatitude(event.target.value)} />
          </Field>
          <Field label="Longitude">
            <input value={longitude} placeholder="28.98" inputMode="decimal" onChange={(event) => setLongitude(event.target.value)} />
          </Field>
        </div>
        <div className="row">
          <Button type="submit" variant="primary">
            Save
          </Button>
          {saved && <span className="dot dot-green">Saved</span>}
        </div>
      </form>
      <section className="panel settings">
        <div className="row">
          <div>
            <h3>Open when you log in</h3>
            <p className="hint">Automations run only while Lumiwiz is open or in the menu bar.</p>
          </div>
          <Toggle
            checked={openAtLogin}
            label="Open when you log in"
            onChange={async (on) => {
              if (await call('setOpenAtLogin', on)) setOpenAtLogin(on);
            }}
          />
        </div>
      </section>
    </>
  );
}
