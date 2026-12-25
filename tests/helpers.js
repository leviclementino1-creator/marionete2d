import { readFileSync } from 'node:fs';
export const file = path => new URL(`../${path}`, import.meta.url);
export const novelo = () => JSON.parse(readFileSync(file('example/character.json'), 'utf8'));
/** Width and height are in the first bytes of every PNG. */
export function pngSize(path) { const b = readFileSync(file(path)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; }
