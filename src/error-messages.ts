import { isRecord } from '@moreflow/sdk-internal/values';
import type { FormCopyOptions } from './messages';

interface ErrorCopy {
  /** German, addressing the visitor with "du". */
  de: string;
  /** German with "Sie", when it differs from the "du" text. */
  deFormal?: string;
  en: string;
}

/**
 * Visitor-facing copy for every known `FormErrorCode`. The server's own
 * `message` is English and written for developers, so localized
 * `formErrorMessage` never shows it.
 */
const errorCopy: Readonly<Record<string, ErrorCopy>> = {
  ABORTED: { de: 'Die Anfrage wurde abgebrochen.', en: 'The request was cancelled.' },
  NETWORK_ERROR: {
    de: 'Die Verbindung ist fehlgeschlagen. Bitte versuche es erneut.',
    deFormal: 'Die Verbindung ist fehlgeschlagen. Bitte versuchen Sie es erneut.',
    en: 'The connection failed. Please try again.',
  },
  FETCH_UNAVAILABLE: {
    de: 'Das Formular kann in dieser Umgebung nicht gesendet werden.',
    en: 'This form cannot be sent in this environment.',
  },
  VALIDATION_ERROR: {
    de: 'Bitte fülle alle Pflichtfelder aus.',
    deFormal: 'Bitte füllen Sie alle Pflichtfelder aus.',
    en: 'Please fill in all required fields.',
  },
  INVALID_RESPONSE: {
    de: 'Der Server hat unerwartet geantwortet. Bitte versuche es erneut.',
    deFormal: 'Der Server hat unerwartet geantwortet. Bitte versuchen Sie es erneut.',
    en: 'The server sent an unexpected response. Please try again.',
  },
  REQUEST_FAILED: {
    de: 'Die Anfrage ist fehlgeschlagen. Bitte versuche es erneut.',
    deFormal: 'Die Anfrage ist fehlgeschlagen. Bitte versuchen Sie es erneut.',
    en: 'The request failed. Please try again.',
  },
  INVALID_SUBMISSION_HEADERS: {
    de: 'Das Formular ist auf dieser Seite falsch eingebunden.',
    en: 'The form is not embedded correctly on this page.',
  },
  INVALID_PHONE_NUMBER: {
    de: 'Bitte gib eine gültige Telefonnummer ein.',
    deFormal: 'Bitte geben Sie eine gültige Telefonnummer ein.',
    en: 'Please enter a valid phone number.',
  },
  INVALID_VERIFICATION_CODE: {
    de: 'Der Code ist ungültig. Bitte überprüfe deine Eingabe.',
    deFormal: 'Der Code ist ungültig. Bitte überprüfen Sie Ihre Eingabe.',
    en: 'The code is invalid. Please check your entry.',
  },
  VERIFICATION_PROOF_EXPIRED: {
    de: 'Der Code ist abgelaufen. Bitte fordere einen neuen Code an.',
    deFormal: 'Der Code ist abgelaufen. Bitte fordern Sie einen neuen Code an.',
    en: 'The code has expired. Please request a new code.',
  },
  VERIFICATION_PROOF_REPLAYED: {
    de: 'Dieser Code wurde bereits verwendet. Bitte fordere einen neuen Code an.',
    deFormal: 'Dieser Code wurde bereits verwendet. Bitte fordern Sie einen neuen Code an.',
    en: 'This code has already been used. Please request a new code.',
  },
  INVALID_VERIFICATION_PROOF: {
    de: 'Die Bestätigung ist ungültig. Bitte fordere einen neuen Code an.',
    deFormal: 'Die Bestätigung ist ungültig. Bitte fordern Sie einen neuen Code an.',
    en: 'The verification is not valid. Please request a new code.',
  },
  INVALID_FORM_DEFINITION: {
    de: 'Das Formular hat ein ungültiges Format.',
    en: 'The form has an invalid format.',
  },
  TURNSTILE_UNAVAILABLE: {
    de: 'Der Spamschutz konnte nicht geladen werden. Bitte lade die Seite neu.',
    deFormal: 'Der Spamschutz konnte nicht geladen werden. Bitte laden Sie die Seite neu.',
    en: 'The spam protection could not be loaded. Please reload the page.',
  },
  FORM_NOT_FOUND: { de: 'Dieses Formular wurde nicht gefunden.', en: 'This form was not found.' },
  FORM_RETIRED: {
    de: 'Dieses Formular ist nicht mehr verfügbar.',
    en: 'This form is no longer available.',
  },
  FORM_UNPUBLISHED: {
    de: 'Dieses Formular ist derzeit nicht verfügbar.',
    en: 'This form is currently unavailable.',
  },
  ORIGIN_NOT_ALLOWED: {
    de: 'Dieses Formular kann auf dieser Website nicht verwendet werden.',
    en: 'This form cannot be used on this website.',
  },
  INVALID_SUBMISSION: {
    de: 'Das Formular konnte nicht übermittelt werden. Bitte prüfe deine Angaben.',
    deFormal: 'Das Formular konnte nicht übermittelt werden. Bitte prüfen Sie Ihre Angaben.',
    en: 'The form could not be submitted. Please check your entries.',
  },
  ANTI_SPAM_REQUIRED: {
    de: 'Bitte warte, bis der Spamschutz geladen ist, und sende das Formular erneut.',
    deFormal: 'Bitte warten Sie, bis der Spamschutz geladen ist, und senden Sie das Formular erneut.',
    en: 'Please wait for the spam protection to load and submit again.',
  },
  ANTI_SPAM_CHALLENGE_REQUIRED: {
    de: 'Bitte bestätige kurz, dass du ein Mensch bist, und sende das Formular erneut.',
    deFormal: 'Bitte bestätigen Sie kurz, dass Sie ein Mensch sind, und senden Sie das Formular erneut.',
    en: 'Please confirm that you are human and submit again.',
  },
  ANTI_SPAM_INVALID: {
    de: 'Der Spamschutz konnte deine Anfrage nicht bestätigen. Bitte versuche es erneut.',
    deFormal: 'Der Spamschutz konnte Ihre Anfrage nicht bestätigen. Bitte versuchen Sie es erneut.',
    en: 'The spam protection could not verify your request. Please try again.',
  },
  IDEMPOTENCY_CONFLICT: {
    de: 'Diese Anfrage wurde bereits gesendet. Bitte lade die Seite neu.',
    deFormal: 'Diese Anfrage wurde bereits gesendet. Bitte laden Sie die Seite neu.',
    en: 'This request was already sent. Please reload the page.',
  },
  RATE_LIMIT: {
    de: 'Zu viele Versuche. Bitte warte einen Moment und versuche es dann erneut.',
    deFormal: 'Zu viele Versuche. Bitte warten Sie einen Moment und versuchen Sie es dann erneut.',
    en: 'Too many attempts. Please wait a moment and try again.',
  },
  FORBIDDEN: { de: 'Diese Anfrage ist nicht erlaubt.', en: 'This request is not allowed.' },
  INVALID_STATE: {
    de: 'Dieses Formular ist derzeit nicht verfügbar.',
    en: 'This form is currently unavailable.',
  },
  PROVIDER_ERROR: {
    de: 'Ein externer Dienst ist gerade nicht erreichbar. Bitte versuche es später erneut.',
    deFormal: 'Ein externer Dienst ist gerade nicht erreichbar. Bitte versuchen Sie es später erneut.',
    en: 'An external service is unavailable right now. Please try again later.',
  },
  INTERNAL_ERROR: {
    de: 'Ein unerwarteter Fehler ist aufgetreten. Bitte versuche es erneut.',
    deFormal: 'Ein unerwarteter Fehler ist aufgetreten. Bitte versuchen Sie es erneut.',
    en: 'An unexpected error occurred. Please try again.',
  },
};

/** Server codes that share another code's copy. */
const codeAliases: Readonly<Record<string, string>> = {
  RATE_LIMITED: 'RATE_LIMIT',
  TURNSTILE_TOKEN_REQUIRED: 'TURNSTILE_UNAVAILABLE',
  TURNSTILE_TOKEN_INVALID: 'TURNSTILE_UNAVAILABLE',
  TURNSTILE_ACTION_MISMATCH: 'TURNSTILE_UNAVAILABLE',
  TURNSTILE_HOSTNAME_NOT_ALLOWED: 'TURNSTILE_UNAVAILABLE',
  TURNSTILE_VERIFICATION_UNAVAILABLE: 'TURNSTILE_UNAVAILABLE',
};

/** The copy for each reason the server refuses an SMS proof with; it reports them all as `VALIDATION_ERROR`. */
const phoneProofRefusalCodes: Readonly<Record<string, string>> = {
  required: 'INVALID_VERIFICATION_PROOF',
  replayed: 'VERIFICATION_PROOF_REPLAYED',
  expired: 'VERIFICATION_PROOF_EXPIRED',
};

/** The code whose copy describes a refused SMS proof (`details.phoneVerification`), if the error is one. */
function phoneProofRefusalCode(error: unknown): string | undefined {
  if (!isRecord(error) || error.code !== 'VALIDATION_ERROR' || !isRecord(error.details)) return undefined;
  const refusal = error.details.phoneVerification;
  return typeof refusal === 'string' ? (phoneProofRefusalCodes[refusal] ?? 'INVALID_VERIFICATION_PROOF') : undefined;
}

function copyText(copy: ErrorCopy, options: FormCopyOptions): string {
  if ((options.language ?? 'de') === 'en') return copy.en;
  return options.formality === 'formal' ? (copy.deFormal ?? copy.de) : copy.de;
}

function errorFields(error: unknown): { code?: string; status?: number; retryable: boolean } {
  if (!isRecord(error)) return { retryable: false };
  return {
    ...(typeof error.code === 'string' ? { code: error.code } : {}),
    ...(typeof error.status === 'number' ? { status: error.status } : {}),
    retryable: error.retryable === true,
  };
}

export interface LocalizedFormErrorOptions extends FormCopyOptions {
  /** Shown for errors without known copy; defaults to the localized `REQUEST_FAILED` text. */
  fallback?: string | undefined;
}

/**
 * The visitor-facing text for a failure: the `messages.errors` override for
 * its code, else the package copy for the code, else a connection hint for
 * retryable failures, else `fallback`. A refused SMS proof uses the copy and the
 * override of its `VERIFICATION_PROOF_*` code; a `VALIDATION_ERROR` override
 * still applies when that code has none.
 */
export function localizedFormErrorMessage(error: unknown, options: LocalizedFormErrorOptions = {}): string {
  const { code, status, retryable } = errorFields(error);
  const text = (key: string): string | undefined => {
    const override = options.messages?.errors?.[key];
    if (override) return override;
    const copy = errorCopy[key];
    return copy ? copyText(copy, options) : undefined;
  };
  const refusalCode = phoneProofRefusalCode(error);
  if (refusalCode) {
    const errors = options.messages?.errors;
    return errors?.[refusalCode] || errors?.VALIDATION_ERROR || (text(refusalCode) ?? '');
  }
  const known =
    code && code !== 'REQUEST_FAILED'
      ? (options.messages?.errors?.[code] ?? text(codeAliases[code] ?? code))
      : undefined;
  if (known) return known;
  if (status === 429) return text('RATE_LIMIT') ?? '';
  if (retryable) return text('NETWORK_ERROR') ?? '';
  return options.fallback ?? text('REQUEST_FAILED') ?? '';
}
