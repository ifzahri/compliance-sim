import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/**
 * Scripts and connections only from the portal itself. Inline styles are needed by Monaco and
 * React Flow. The dev server is left out because hot reload relies on inline scripts.
 */
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const contentSecurityPolicy = (): Plugin => ({
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
      injectTo: 'head-prepend',
    },
  ],
});

/** Monaco ships its own older DOMPurify, which npm cannot update. Use the patched package. */
const patchedDomPurify = (): Plugin => ({
  name: 'patched-dompurify',
  enforce: 'pre',
  resolveId: (source, importer) =>
    source.endsWith('/dompurify/dompurify.js') && importer?.includes('monaco-editor')
      ? fileURLToPath(import.meta.resolve('dompurify'))
      : undefined,
});

// The same optional settings file the API reads.
const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const headers = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
};
const server = {
  host: '127.0.0.1',
  port: Number(process.env.WEB_PORT ?? 5173),
  strictPort: true,
  headers,
  proxy: { '/api': `http://127.0.0.1:${process.env.PORT ?? 4600}` },
};

export default defineConfig({
  plugins: [patchedDomPurify(), react(), tailwindcss(), contentSecurityPolicy()],
  server,
  preview: server,
  // Monaco is one large, lazily loaded chunk.
  build: { chunkSizeWarningLimit: 5000 },
});
