import { validationErrorInit } from '@moreflow/sdk-internal/errors';
import { MoreflowFormError } from './error';

const TURNSTILE_SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const TURNSTILE_SCRIPT_STATE_ATTR = 'data-moreflow-turnstile';
const TURNSTILE_LOAD_TIMEOUT_MS = 15_000;

export type TurnstileMountOptions = {
  siteKey: string;
  action?: string | undefined;
  onToken?: ((token: string) => void) | undefined;
  onExpired?: (() => void) | undefined;
  onError?: (() => void) | undefined;
};

export type MountedTurnstile = {
  reset(): void;
  destroy(): void;
};

type TurnstileApi = {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
};

type TurnstileWindow = Window & { turnstile?: TurnstileApi | undefined };

let scriptPromise: Promise<TurnstileApi> | undefined;

function turnstileUnavailable(message: string, retryable: boolean) {
  return new MoreflowFormError({ message, code: 'TURNSTILE_UNAVAILABLE', retryable });
}

function currentTurnstile() {
  return (window as TurnstileWindow).turnstile;
}

function loadTurnstileScript() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(turnstileUnavailable('Turnstile can only be mounted in a browser.', false));
  }
  const loaded = currentTurnstile();
  if (loaded) return Promise.resolve(loaded);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${TURNSTILE_SCRIPT_URL}"][${TURNSTILE_SCRIPT_STATE_ATTR}="pending"]`
    );
    const owned = !existing;
    const script = existing ?? document.createElement('script');
    let settled = false;

    const cleanup = () => {
      clearTimeout(timeoutId);
      script.removeEventListener('load', onLoad);
      script.removeEventListener('error', onError);
    };

    const succeed = (api: TurnstileApi) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (owned) script.setAttribute(TURNSTILE_SCRIPT_STATE_ATTR, 'loaded');
      scriptPromise = undefined;
      resolve(api);
    };

    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (owned) script.remove();
      scriptPromise = undefined;
      reject(turnstileUnavailable(message, true));
    };

    const onLoad = () => {
      const api = currentTurnstile();
      if (api) succeed(api);
      else fail('Turnstile loaded without its browser API.');
    };

    const onError = () => {
      fail('Turnstile browser script could not be loaded.');
    };

    const timeoutId = setTimeout(() => {
      const api = currentTurnstile();
      if (api) succeed(api);
      else fail('Turnstile browser script timed out while loading.');
    }, TURNSTILE_LOAD_TIMEOUT_MS);

    script.addEventListener('load', onLoad, { once: true });
    script.addEventListener('error', onError, { once: true });
    if (owned) {
      script.src = TURNSTILE_SCRIPT_URL;
      script.async = true;
      script.setAttribute(TURNSTILE_SCRIPT_STATE_ATTR, 'pending');
      document.head.append(script);
    }
  });
  return scriptPromise;
}

/**
 * Optional browser rendering helper for a discovered managed Turnstile site
 * key. The package remains headless unless a consumer explicitly calls this.
 */
export async function mountTurnstile(
  container: HTMLElement,
  options: TurnstileMountOptions
): Promise<MountedTurnstile> {
  if (!options.siteKey.trim()) {
    throw new MoreflowFormError(validationErrorInit('siteKey', 'A Turnstile siteKey is required.'));
  }
  const api = await loadTurnstileScript();
  // The async explicit-render script is usable after its load event.
  const widgetId = api.render(container, {
    sitekey: options.siteKey,
    action: options.action ?? 'public_form',
    appearance: 'interaction-only',
    execution: 'render',
    theme: 'auto',
    'response-field': false,
    callback: options.onToken,
    'expired-callback': options.onExpired,
    'error-callback': options.onError,
  });
  let destroyed = false;
  return {
    reset() {
      if (!destroyed) api.reset(widgetId);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      api.remove(widgetId);
    },
  };
}
