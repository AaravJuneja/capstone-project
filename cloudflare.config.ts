import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'capstone',
    compatibilityDate: '2026-09-11',
    compatibilityFlags: ['nodejs_compat'],
    domains: ['capstone.squeakyfiddlepro.me'],
    workersDev: true,
    previewUrls: true,
    observability: { enabled: true },
    env: { OPENROUTER_API_KEY: bindings.secret() },
  },
});
