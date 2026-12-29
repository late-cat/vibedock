import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/** `npm run preview` sends the same security headers as the live host, so a page they would break is caught here. */
const headers = Object.fromEntries(readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').split('\n').flatMap(line => {
  const header = line.match(/^\s+([\w-]+):\s*(.+)$/);
  return header ? [[header[1], header[2]]] : [];
}));

export default defineConfig({ plugins: [react(), tailwindcss()], preview: { headers } });
