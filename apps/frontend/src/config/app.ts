// App-wide settings. In demo mode (`npm run dev:demo`) these values come from
// demo.config.local.json via VITE_* variables set by scripts/demo.mjs.

const env = import.meta.env;

export const IS_DEMO = env.MODE === 'demo';

// Initial COP per USD rate, used until one is set in Settings. Override with
// VITE_COP_PER_USD (demo mode sets it from currency.copPerUsd).
const parsedRate = Number(env.VITE_COP_PER_USD);
export const DEFAULT_COP_PER_USD =
  Number.isFinite(parsedRate) && parsedRate > 0 ? parsedRate : 3647;

export const PROFILE = {
  displayName: (env.VITE_PROFILE_NAME as string | undefined) || 'test-user',
  github: (env.VITE_PROFILE_GITHUB as string | undefined) || 'github.com/deynerhiguera',
};

// Pre-filled login in demo mode, so recording starts with a single click.
export const DEMO_LOGIN = IS_DEMO
  ? {
      email: (env.VITE_DEMO_EMAIL as string | undefined) ?? '',
      password: (env.VITE_DEMO_PASSWORD as string | undefined) ?? '',
    }
  : null;
