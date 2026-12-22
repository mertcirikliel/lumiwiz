import { useState } from 'react';
import { Icon } from './Icon.jsx';

const countries = new Intl.DisplayNames(['en'], { type: 'region' });
const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ı', 'i').toLowerCase();

let loading = null;
/** The city list, largest first. It is loaded only when someone starts typing. */
function loadCities() {
  loading ??= import('../data/cities.txt?raw').then(({ default: text }) =>
    text.trim().split('\n').map((line) => {
      const [name, code, latitude, longitude] = line.split('|');
      const [country, state] = code.split('-');
      return { key: line, search: plain(name), city: [name, state, countries.of(country)].filter(Boolean).join(', '), latitude: Number(latitude), longitude: Number(longitude) };
    }),
  );
  return loading;
}

/** Finds a city without going online. "value" is a location as { city, latitude, longitude }, or null. */
export function CityPicker({ value, onChange }) {
  // What is being typed, or null while the chosen city is shown.
  const [text, setText] = useState(null);
  const [found, setFound] = useState([]);
  const chosen = value ? (value.city ?? `${value.latitude}, ${value.longitude}`) : '';

  const type = async (next) => {
    setText(next);
    const wanted = plain(next.trim());
    const cities = await loadCities();
    setFound(wanted.length < 2 ? [] : cities.filter(({ search }) => search.startsWith(wanted)).slice(0, 6));
  };
  const choose = ({ city, latitude, longitude }) => {
    onChange({ city, latitude, longitude });
    setText(null);
  };

  return (
    <div className="city-picker" onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setText(null)}>
      <Icon name="pin" size={18} />
      <input
        value={text ?? chosen}
        placeholder="Type a city"
        aria-label="Your city"
        onFocus={(event) => event.target.select()}
        onChange={(event) => type(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && text && found.length > 0) choose(found[0]);
          if (event.key === 'Escape') setText(null);
        }}
      />
      {text?.trim().length > 1 && (
        <div className="menu-items">
          {found.map((item) => (
            <button key={item.key} type="button" onClick={() => choose(item)}>
              {item.city}
            </button>
          ))}
          {found.length === 0 && <p>Not found. Choose the nearest larger city.</p>}
        </div>
      )}
    </div>
  );
}
