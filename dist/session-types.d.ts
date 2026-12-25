import type { AcquisitionTrackingSetting } from './_internal/acquisition-tracking.js';
import type { AcquisitionTracking, StorageLike, TrackingCaptureOptions } from '@moreflow/tracking';
import type { CountryCode } from 'libphonenumber-js';
import type { PublicFormDefinition, PublicFormRegularPage, PublicFormThankYouPage, PublicFormTurnstileProtection } from './definition';
import type { JsonObject, JsonValue } from './json';
import type { FormFormality, FormMessageLanguage, FormMessageOverrides } from './messages';
import type { PhoneVerificationBotChallengeOptions } from './phone-verification';
import type { FormValidationCode } from './validation';
export interface FormSessionOptions extends PhoneVerificationBotChallengeOptions {
    /**
     * The Moreflow API origin. Defaults to `https://api.moreflow.io`; pass `''`
     * to call your page's own origin behind a same-origin proxy.
     */
    baseUrl?: string | undefined;
    /** Sends `Authorization: Bearer <token>` with every request. */
    token?: string | undefined;
    headers?: Record<string, string> | undefined;
    fetchImpl?: typeof fetch | undefined;
    /** Storage for the submission idempotency record; defaults to sessionStorage. */
    storage?: StorageLike | undefined;
    /** Render and submit language. Defaults to `definition.language`, then `'de'`. */
    language?: FormMessageLanguage | undefined;
    /** German copy with "du" (`'informal'`, the default) or "Sie" (`'formal'`). */
    formality?: FormFormality | undefined;
    /** Your copy for message keys, validation codes and error codes. */
    messages?: FormMessageOverrides | undefined;
    /**
     * The company name your consent copy shows. Defaults to
     * `definition.companyName`, the name Moreflow evidences the consent with;
     * override it only if your page really shows another name.
     */
    companyName?: string | undefined;
    /** Country for phone numbers typed without a country code. Defaults to `definition.phoneCountry`. */
    defaultCountry?: CountryCode | null | undefined;
    initialValues?: Readonly<Record<string, JsonValue | undefined>> | undefined;
    /**
     * The visitor's tracking consent at submit time (see `submitWithRetry`).
     * Without consent (the default) a submission carries only the UTM parameters
     * and ad click ids of the page URL, with no cookie or storage access; pass
     * `true` or a function that returns `true` once the visitor agreed in your
     * consent banner to also capture ad cookies and keep the values in storage.
     */
    acquisitionTracking?: AcquisitionTrackingSetting | undefined;
    /** Capture options or a replacement callback; used only with tracking consent. */
    trackingCapture?: TrackingCaptureOptions | (() => AcquisitionTracking | undefined) | undefined;
    utmParams?: JsonObject | undefined;
    consent?: JsonObject | undefined;
    /** Submission retry attempts; see `submitWithRetry`. */
    maxAttempts?: number | undefined;
}
/** `editing` while the visitor fills in steps, `verifying` while a submission waits for the SMS code. */
export type FormSessionStatus = 'editing' | 'verifying' | 'submitting' | 'submitted';
export interface FormSessionIssue {
    componentId: string;
    componentType: string;
    code: FormValidationCode;
    /** Localized with the session's language, formality and `messages.validation`. */
    message: string;
}
export interface FormSessionError {
    /** The `FormErrorCode`, or `REQUEST_FAILED` for errors without one. */
    code: string;
    /** Localized with the session's language, formality and `messages.errors`. */
    message: string;
    retryable: boolean;
    /** The caught error, for logging. */
    cause: unknown;
}
export interface FormSessionPhoneVerification {
    /** The phone component that needs verification. */
    componentId: string;
    status: 'idle' | 'sending' | 'code_sent' | 'checking' | 'verified';
    /** The E.164 number the code went to, or the verified number. */
    phoneNumber: string | undefined;
    /** The code typed so far (see `phoneVerification.setCode`). */
    code: string;
    expiresAt: string | undefined;
    error: FormSessionError | null;
}
export interface FormSessionTurnstile {
    /**
     * True while a Turnstile widget should be shown: up front for a site key with mode `flag` or
     * `require`, and during a spam challenge (`challenge`). Render the widget container while it is true.
     */
    enabled: boolean;
    /** With `require`, `submit` waits for a token; with `flag` it submits without one; `challenge` shows a widget only on suspicion. */
    mode: PublicFormTurnstileProtection['mode'];
    /** The site key to render; during a challenge, the one the server sent with `ANTI_SPAM_CHALLENGE_REQUIRED`. */
    siteKey: string;
    token: string | null;
    status: 'disabled' | 'loading' | 'ready' | 'error';
    /**
     * True while the server asked the visitor to prove they are human before it accepts the submission.
     * `status` stays `submitting`; once the widget issues a token the session resubmits by itself. If no
     * container is mounted within 1.5 s, the session shows the widget in its own overlay.
     */
    challenge: boolean;
}
export interface FormSessionResult {
    /** The acknowledgement the server returned: `id`, `formId`, `status` (always "accepted"), `submittedAt`, `testMode`. */
    submission: unknown;
    idempotencyKey: string;
    replayed: boolean;
    /** The thank-you page to render when there is no `redirectUrl`. */
    thankYou: PublicFormThankYouPage | undefined;
    /** An absolute http(s) URL from `settings.thankYouPageUrl`; navigate there yourself. */
    redirectUrl: string | undefined;
}
/** `componentId` names the phone component to show the box at. */
export interface FormSessionSmsConsent extends Pick<FormSessionPhoneVerification, 'componentId'> {
    text: string;
    terms: string;
    termsUrl: string;
    privacy: string;
    privacyUrl: string;
    ticked: boolean;
}
export interface FormSessionSnapshot {
    definition: PublicFormDefinition;
    language: FormMessageLanguage;
    /** The company name consent copy shows; the `marketing_consent` box is hidden without one. */
    companyName: string | undefined;
    /** Visitor-facing wizard steps (hidden components already removed). */
    steps: readonly PublicFormRegularPage[];
    stepIndex: number;
    step: PublicFormRegularPage | undefined;
    isFirstStep: boolean;
    isLastStep: boolean;
    /** 0 on the first step, 1 once submitted. */
    progress: number;
    values: Readonly<Record<string, JsonValue | undefined>>;
    /** Issues by component id; `next` fills the current step's, `submit` every step's. */
    issues: Readonly<Record<string, FormSessionIssue>>;
    /** The first invalid component after a failed `next`/`submit`; focus it. */
    focusComponentId: string | undefined;
    status: FormSessionStatus;
    /** A form-level failure to show near the buttons. */
    error: FormSessionError | null;
    /** Null unless the form requires SMS verification of a phone field. */
    phoneVerification: FormSessionPhoneVerification | null;
    /**
     * Render a text input with this name inside `<div hidden inert aria-hidden="true">` and report its value
     * with `setHoneypot`. Not off-screen: Android autofill fills focusable inputs named `website`.
     */
    honeypot: {
        name: string;
        value: string;
    };
    /**
     * The optional SMS consent checkbox of a US seller, in the session's language; null for every other form. Show the
     * text and both links unchanged, unticked, and report a change with `setSmsConsent`. Submitting works without it.
     */
    smsConsent: FormSessionSmsConsent | null;
    turnstile: FormSessionTurnstile;
    result: FormSessionResult | null;
    /** Resolved button texts from the form settings. */
    labels: {
        submit: string;
        continue: string;
    };
}
export interface FormSessionPhoneVerificationActions {
    /** Texts a code to the entered number. `submit` calls it for you when needed. */
    sendCode(): Promise<boolean>;
    setCode(code: string): void;
    /** Checks the code (the stored one unless given) and continues a pending submission. */
    verify(code?: string): Promise<boolean>;
    /** Texts a new code to the same number. */
    resend(): Promise<boolean>;
    /** Drops the challenge and returns to the step with the phone field. */
    changeNumber(): void;
}
export interface FormSessionTurnstileActions {
    /** Renders the Moreflow Turnstile widget into `container`; returns a cleanup function. */
    mount(container: HTMLElement): Promise<() => void>;
    /** For a widget you render yourself: report its token (or `null` when it expired). */
    setToken(token: string | null): void;
    /** For a widget you render yourself: report that it failed to load. */
    fail(): void;
}
export interface FormSession {
    getSnapshot(): FormSessionSnapshot;
    subscribe(listener: () => void): () => void;
    setValue(componentId: string, value: JsonValue | undefined): void;
    /** Validates a field the visitor left, once it holds a value. */
    blur(componentId: string): void;
    /** Validates the current step, then moves on, or submits on the last step. */
    next(): Promise<boolean>;
    back(): boolean;
    /** Validates every step, runs phone verification when required, then submits. */
    submit(): Promise<boolean>;
    reset(): void;
    setHoneypot(value: string): void;
    /** Reports the box of `snapshot.smsConsent`. It counts only with a phone number and is never stored in the browser. */
    setSmsConsent(ticked: boolean): void;
    phoneVerification: FormSessionPhoneVerificationActions;
    turnstile: FormSessionTurnstileActions;
    /** Resolves a label, placeholder or checkbox text in the session's language and copy. */
    message(value: string | null | undefined): string;
    /** The `marketing_consent` box text naming `companyName`, or undefined when it must stay hidden. */
    marketingConsentText(): string | undefined;
    /** Aborts requests in flight and removes a mounted Turnstile widget; the session stays usable. */
    dispose(): void;
}
