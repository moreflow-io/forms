import { type PublicFormDefinition } from './definition';
import type { FormSession, FormSessionOptions } from './session-types';
export { toFormSessionError } from './session-errors';
export type { FormSession, FormSessionError, FormSessionIssue, FormSessionOptions, FormSessionPhoneVerification, FormSessionPhoneVerificationActions, FormSessionResult, FormSessionSmsConsent, FormSessionSnapshot, FormSessionStatus, FormSessionTurnstile, FormSessionTurnstileActions, } from './session-types';
/**
 * A framework-agnostic store that runs a public form for a custom embed: wizard
 * steps, values, localized validation, phone verification, honeypot,
 * Turnstile, submission and the thank-you result. Render from `getSnapshot()`
 * and re-render on `subscribe`; the actions keep the hosted form's rules.
 */
export declare function createFormSession(definition: PublicFormDefinition, options?: FormSessionOptions): FormSession;
