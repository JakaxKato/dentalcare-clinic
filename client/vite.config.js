import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { env } from 'node:process';

const revision = env.VERCEL_GIT_COMMIT_SHA || env.GITHUB_SHA;

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'release-revision',
      apply: 'build',
      transformIndexHtml() {
        if (/^[a-f0-9]{40}$/.test(revision)) {
          return [{ tag: 'meta', attrs: { name: 'revision', content: revision }, injectTo: 'head' }];
        }
      },
    },
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5000',
      '/uploads': 'http://localhost:5000',
    },
  },
});
