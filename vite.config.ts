import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';
import { getColorTokens } from './scripts/build-tokens.mjs';

const colors = getColorTokens();

// På GitHub Pages ligger appen under /<repo>/ (sätts av Actions-flödet)
const base = process.env.VITE_BASE ?? '/';

// Versionsnummer = antal commits. Räknas upp vid varje ändring som pushas.
function appVersion(): string {
  try {
    return execSync('git rev-list --count HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '0';
  }
}

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(appVersion()) },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'],
    // Deno-testerna under supabase/ körs med `deno test`, inte vitest.
    exclude: ['.claude/**', 'node_modules/**', 'dist/**', 'supabase/**'],
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'iSkafferi',
        short_name: 'iSkafferi',
        lang: 'sv',
        display: 'standalone',
        start_url: base,
        scope: base,
        theme_color: colors.bg,
        background_color: colors.bg,
        icons: [
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
    }),
  ],
});
