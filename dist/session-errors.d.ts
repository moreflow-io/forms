import type { FormCopyOptions } from './messages';
import type { FormSessionError } from './session-types';
export declare function errorCode(error: unknown): string;
export declare function challengeSiteKey(error: unknown): string | undefined;
/**
 * Whether the server refused the submission's SMS phone proof: a VALIDATION_ERROR whose
 * `details.phoneVerification` says `required`, `replayed` or `expired`.
 */
export declare function phoneProofRefused(error: unknown): boolean;
/** A caught failure as session state, with its localized message. */
export declare function toFormSessionError(error: unknown, copy: FormCopyOptions): FormSessionError;
