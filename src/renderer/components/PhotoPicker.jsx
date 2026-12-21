import { photo, photoNames } from '../photos.js';

export function PhotoPicker({ prefix, value, onChange }) {
  return (
    <div className="photo-picker" role="radiogroup" aria-label="Photo">
      {photoNames(prefix).map((name) => (
        <button key={name} type="button" role="radio" aria-checked={name === value} aria-label={name} onClick={() => onChange(name)}>
          <img src={photo(name)} alt="" />
        </button>
      ))}
    </div>
  );
}
