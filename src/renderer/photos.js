const files = import.meta.glob('./photos/*.webp', { eager: true, import: 'default' });

const PHOTOS = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.slice('./photos/'.length, -'.webp'.length), url]));

export const photo = (name) => PHOTOS[name];

export const photoNames = (prefix) => Object.keys(PHOTOS).filter((name) => name.startsWith(prefix));
