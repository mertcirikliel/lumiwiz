import { blurredPhoto, photo } from '../photos.js';

/**
 * Fills a card with a photo that fades into a frosted, darker version of itself behind the controls.
 * The card sets --photo-height, which is how far down the sharp photo reaches.
 */
export function Photo({ name, dimmed = false }) {
  return (
    <span className="photo" data-dimmed={dimmed} aria-hidden="true">
      <img src={blurredPhoto(name)} alt="" />
      <img src={photo(name)} alt="" />
    </span>
  );
}
