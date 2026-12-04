import type { FormMessageLanguage } from './messages';
export type TurnstileChallengeOverlay = {
    /** The element to render the Turnstile widget into. */
    container: HTMLElement;
    remove(): void;
};
/**
 * A centered dialog the session renders a spam challenge into when the page
 * mounted no Turnstile container of its own. Returns undefined outside a browser.
 */
export declare function createTurnstileChallengeOverlay(language: FormMessageLanguage): TurnstileChallengeOverlay | undefined;
