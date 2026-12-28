// Stand-in for the ASSETS binding in the direct Worker tests.
import './build-browser.mjs';
import { readFile, stat } from 'node:fs/promises';
export const browserAssets = {
  async fetch(url, init) {
    const path = new URL(url).pathname;
    if (!/^\/nomad-browser\/[a-z]+-[a-f0-9]{64}\.txt$/.test(path)) return new Response(null, { status: 404 });
    const file = new URL('../public' + path, import.meta.url);
    if (init?.method === 'HEAD') { await stat(file); return new Response(null); }
    return new Response(await readFile(file));
  },
};
