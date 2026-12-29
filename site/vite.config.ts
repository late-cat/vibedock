import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/** `npm run preview` sends the same security headers as the live host, so a page they would break is caught here. */
const live = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as { headers: { headers: { key: string; value: string }[] }[] };
const headers = Object.fromEntries(live.headers.flatMap(rule => rule.headers.map(h => [h.key, h.value])));

export default defineConfig({ plugins: [react(), tailwindcss()], preview: { headers } });
