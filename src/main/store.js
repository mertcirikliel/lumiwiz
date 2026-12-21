import fs from 'node:fs';
import path from 'node:path';

/** A small JSON file. Writes go to a temporary file first, so a crash cannot leave half a file. */
export class JsonStore {
  constructor(file, defaults) {
    this.file = file;
    this.data = structuredClone(defaults);
    try {
      Object.assign(this.data, JSON.parse(fs.readFileSync(file, 'utf8')));
    } catch (error) {
      if (error.code === 'ENOENT') return;
      // Keep a damaged file for recovery instead of overwriting it.
      if (error instanceof SyntaxError) fs.renameSync(file, `${file}.broken`);
      else throw error;
    }
  }

  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const temporary = `${this.file}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(this.data, null, 2));
    fs.renameSync(temporary, this.file);
  }
}

export function cleanName(name) {
  const trimmed = String(name ?? '').trim().slice(0, 40);
  if (!trimmed) throw new Error('Enter a name');
  return trimmed;
}
