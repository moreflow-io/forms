import { formErrorMessage, MoreflowFormError } from './error';
import type { FormCopyOptions } from './messages';
import type { FormSessionError } from './session-types';

export function errorCode(error: unknown): string {
  const code = error && typeof error === 'object' ? (error as { code?: unknown }).code : undefined;
  return typeof code === 'string' ? code : 'REQUEST_FAILED';
}

export function challengeSiteKey(error: unknown): string | undefined {
  if (errorCode(error) !== 'ANTI_SPAM_CHALLENGE_REQUIRED') return undefined;
  const details = (error as { details?: unknown }).details;
  const siteKey = details && typeof details === 'object' ? (details as { siteKey?: unknown }).siteKey : undefined;
  return typeof siteKey === 'string' && siteKey.trim() ? siteKey : undefined;
}

/**
 * Whether the server refused the submission's SMS phone proof: a VALIDATION_ERROR whose
 * `details.phoneVerification` says `required`, `replayed` or `expired`.
 */
export function phoneProofRefused(error: unknown): boolean {
  return (
    error instanceof MoreflowFormError &&
    error.code === 'VALIDATION_ERROR' &&
    typeof error.details.phoneVerification === 'string'
  );
}

/** A caught failure as session state, with its localized message. */
export function toFormSessionError(error: unknown, copy: FormCopyOptions): FormSessionError {
  return {
    code: errorCode(error),
    message: formErrorMessage(error, copy),
    retryable: Boolean(error && typeof error === 'object' && (error as { retryable?: unknown }).retryable),
    cause: error,
  };
}
