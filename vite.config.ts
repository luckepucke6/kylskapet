import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { getColorTokens } from './scripts/build-tokens.mjs';

const colors = getColorTokens();

// På GitHub Pages ligger appen under /<repo>/ (sätts av Actions-flödet)
const base = process.env.VITE_BASE ?? '/';

export default defineConfig({
  base,
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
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
        name: 'Skafferiappen',
        short_name: 'Skafferiappen',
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
