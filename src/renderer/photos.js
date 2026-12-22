const load = (files) => Object.fromEntries(Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -'.webp'.length), url]));

const PHOTOS = load(import.meta.glob('./photos/*.webp', { eager: true, import: 'default' }));
// The same photos at 32 pixels wide. Stretched over a card they look like frosted glass,
// without the graphics work of a live blur.
const BLURRED = load(import.meta.glob('./photos/blur/*.webp', { eager: true, import: 'default' }));

export const photo = (name) => PHOTOS[name];
export const blurredPhoto = (name) => BLURRED[name];

export const photoNames = (prefix) => Object.keys(PHOTOS).filter((name) => name.startsWith(prefix));
