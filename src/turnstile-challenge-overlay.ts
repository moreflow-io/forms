import type { FormMessageLanguage } from './messages';

export type TurnstileChallengeOverlay = {
  /** The element to render the Turnstile widget into. */
  container: HTMLElement;
  remove(): void;
};

const overlayLabel: Record<FormMessageLanguage, string> = {
  de: 'Sicherheitsprüfung',
  en: 'Security check'
};

/**
 * A centered dialog the session renders a spam challenge into when the page
 * mounted no Turnstile container of its own. Returns undefined outside a browser.
 */
export function createTurnstileChallengeOverlay(
  language: FormMessageLanguage
): TurnstileChallengeOverlay | undefined {
  if (typeof document === 'undefined' || !document.body) return undefined;
  const overlay = document.createElement('div');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', overlayLabel[language]);
  overlay.setAttribute('data-moreflow-turnstile-challenge', '');
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.4)';
  const container = document.createElement('div');
  container.style.cssText = 'background:#fff;border-radius:12px;padding:16px;min-width:300px;min-height:65px';
  overlay.append(container);
  document.body.append(overlay);
  return {
    container,
    remove() {
      overlay.remove();
    }
  };
}
