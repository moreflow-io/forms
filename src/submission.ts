import {
  type AcquisitionTrackingSetting,
  acquisitionTrackingConsented,
  captureUrlAcquisitionTracking,
} from '@moreflow/sdk-internal/acquisition-tracking';
import { canonicalJson } from '@moreflow/sdk-internal/canonical-json';
import { trackWebsiteConversion } from '@moreflow/sdk-internal/conversion-tracking';
import {
  abortedErrorInit,
  fetchUnavailableInit,
  networkErrorInit,
  operationErrorInit,
  retryableStatus,
  validationErrorInit,
} from '@moreflow/sdk-internal/errors';
import { readResponseBody, resolveBaseUrl, resolveFetch } from '@moreflow/sdk-internal/http';
import { type PageExperimentAssignment, pageExperimentAssignments } from '@moreflow/sdk-internal/page-experiments';
import { abortableSleep, retryDelayMs as nextRetryDelayMs, parseRetryAfterSeconds } from '@moreflow/sdk-internal/retry';
import { createRandomId } from '@moreflow/sdk-internal/values';
import { pageVisitReference } from '@moreflow/sdk-internal/visit-reference';
import {
  type AcquisitionTracking,
  captureAcquisitionTracking,
  resolveStorage,
  type StorageLike,
  type TrackingCaptureOptions,
} from '@moreflow/tracking';
import { MoreflowFormError } from './error';
import { formExperimentFor, mergeExperimentVariants } from './form-experiment';
import type { JsonObject, JsonValue } from './json';
import type { FormMessageLanguage } from './messages';

/** @deprecated Use AcquisitionTracking from @moreflow/tracking for new shared integrations. */
export type PublicFormTracking = AcquisitionTracking;

/** Key-order- and locale-independent JSON of a submission, for its idempotency fingerprint. */
export function serializeForFingerprint(value: unknown): string {
  return canonicalJson(value);
}

function djb2Hash(value: string): string {
  let hash = 5381;
  for (let index = 0; index < value.length; index += 1) {
    hash = (Math.imul(hash, 33) ^ value.charCodeAt(index)) | 0;
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export async function fingerprintPayload(value: unknown): Promise<string> {
  const serialized = serializeForFingerprint(value);
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.subtle) {
    try {
      const digest = await cryptoApi.subtle.digest('SHA-256', new TextEncoder().encode(serialized));
      return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
    } catch {
      // Some browser contexts expose crypto.subtle but reject digest operations.
    }
  }
  return `djb2-${djb2Hash(serialized)}`;
}

/** A v4 UUID from Web Crypto, or a non-cryptographic `mf_` id where Web Crypto is unavailable. */
export function createIdempotencyKey(): string {
  return createRandomId();
}

export interface IdempotencyAttempt {
  key: string;
  payloadHash: string;
  requestBody?: string;
}

export interface IdempotencyStore {
  prepare(payload: unknown, createRequestBody?: (key: string) => string): Promise<IdempotencyAttempt>;
  read(): IdempotencyAttempt | null;
  /**
   * Drops the persisted request body (the respondent's answers) but keeps the
   * key and payload hash, so a resubmission of the same payload still reuses
   * the key. Used after a terminal server answer, where no byte-exact replay
   * is needed.
   */
  forgetRequestBody(): void;
  clear(): void;
}

function parseAttempt(value: string | null): IdempotencyAttempt | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object') return null;
    const key = Reflect.get(parsed, 'key');
    const payloadHash = Reflect.get(parsed, 'payloadHash');
    const requestBody = Reflect.get(parsed, 'requestBody');
    return typeof key === 'string' && key.length > 0 && typeof payloadHash === 'string'
      ? { key, payloadHash, ...(typeof requestBody === 'string' ? { requestBody } : {}) }
      : null;
  } catch {
    return null;
  }
}

export function createIdempotencyStore(options: {
  storage?: StorageLike | undefined;
  storageKey: string;
}): IdempotencyStore {
  const storage = resolveStorage(options.storage);
  let current = parseAttempt(storage.getItem(options.storageKey));

  return {
    async prepare(payload, createRequestBody) {
      const payloadHash = await fingerprintPayload(payload);
      if (current?.payloadHash === payloadHash && (!createRequestBody || current.requestBody !== undefined)) {
        return current;
      }

      // Keep the key when only the stored body is missing (records written by
      // older versions), so a pending server-side attempt can still be replayed.
      const key = current?.payloadHash === payloadHash ? current.key : createIdempotencyKey();
      const next: IdempotencyAttempt = { key, payloadHash };
      if (createRequestBody) next.requestBody = createRequestBody(key);
      current = next;
      storage.setItem(options.storageKey, JSON.stringify(next));
      return next;
    },
    read() {
      current = parseAttempt(storage.getItem(options.storageKey));
      return current;
    },
    forgetRequestBody() {
      if (!current || current.requestBody === undefined) return;
      current = { key: current.key, payloadHash: current.payloadHash };
      storage.setItem(options.storageKey, JSON.stringify(current));
    },
    clear() {
      current = null;
      storage.removeItem(options.storageKey);
    },
  };
}

export interface PublicFormSubmissionInput {
  data: JsonObject;
  /**
   * Optional and ignored for mapping: Moreflow maps `data` to client fields
   * from the stored published form. Accepted so older embeds keep working.
   */
  fieldMatching?: JsonValue[] | undefined;
  utmParams?: JsonObject | undefined;
  tracking?: PublicFormTracking | undefined;
  consent?: JsonObject | undefined;
  /**
   * The language the visitor saw the form in. Moreflow rebuilds the consent
   * text of a ticked `marketing_consent` box in this language to evidence the
   * consent, so pass the `language` you rendered with. Defaults to `'de'`, the
   * default of `resolveFormMessage` and `marketingConsentText`.
   */
  locale?: FormMessageLanguage | undefined;
  spam?: JsonObject | undefined;
  /**
   * The SMS proof of a phone field with `verifyPhone`: the `challengeId` of the code the visitor
   * passed with `checkPhoneVerification`. Required when that field has a value; Moreflow accepts
   * each proof for one submission of its form. `createFormSession` sends it for you.
   */
  phoneVerification?: { challengeId: string } | undefined;
  /**
   * Only when the visitor ticked the box of `definition.smsConsent`: the version of the text you showed and the page's
   * address. Leave it out otherwise. `createFormSession` sends it for you.
   */
  smsConsent?: { version: string; pageUrl?: string | undefined } | undefined;
  formEntryId?: string | undefined;
  /**
   * The experiment variants the visitor saw. Unset, the page's assignments from the tracker's memory
   * are sent (`pageExperimentAssignments`, never stored by the SDK); `[]` sends none. Moreflow stores
   * them with the lead only while the account allows it.
   */
  experimentVariants?: PageExperimentAssignment[] | undefined;
}

export interface SubmitWithRetryOptions {
  formId: string;
  input: PublicFormSubmissionInput;
  /**
   * The visitor's tracking consent, used when no `input.tracking` is passed.
   * Without consent (the default) the submission carries only the UTM
   * parameters and ad click ids of the current page URL, with no cookie or
   * storage access. Pass `true`, or a function that returns `true` once the
   * visitor agreed in your consent banner, to also capture ad cookies
   * (`_fbp`, `_fbc`, `_ttp`), referrer and landing page, kept in browser storage.
   */
  acquisitionTracking?: AcquisitionTrackingSetting | undefined;
  /**
   * Capture options or a callback replacing the built-in capture; used only
   * with consent. Unset options use `configureAcquisitionTracking()`, so a page
   * that configures it once submits the same values it captures on every
   * route change. Without consent only `location` is read from the options.
   */
  trackingCapture?: TrackingCaptureOptions | (() => PublicFormTracking | undefined) | undefined;
  /**
   * The Moreflow API origin. Defaults to `https://api.moreflow.io`; pass `''`
   * to call your page's own origin behind a same-origin proxy.
   */
  baseUrl?: string | undefined;
  /** Sends `Authorization: Bearer <token>` with every submission attempt. */
  token?: string | undefined;
  /** Additional request headers sent with every submission attempt. */
  headers?: Record<string, string> | undefined;
  fetchImpl?: typeof fetch | undefined;
  storage?: StorageLike | undefined;
  maxAttempts?: number | undefined;
  retryDelayMs?: number | undefined;
  maxRetryDelayMs?: number | undefined;
  sleep?: ((milliseconds: number) => Promise<void>) | undefined;
  signal?: AbortSignal | undefined;
}

export interface SubmitWithRetryResult<T = unknown> {
  data: T;
  response: Response;
  idempotencyKey: string;
  replayed: boolean;
}

function submissionHeaders(options: SubmitWithRetryOptions): Headers {
  try {
    const headers = new Headers(options.headers);
    headers.set('Content-Type', 'application/json');
    if (options.token) headers.set('Authorization', `Bearer ${options.token}`);
    return headers;
  } catch (cause) {
    throw new MoreflowFormError({
      message: 'The form submission headers or token contain an invalid value.',
      code: 'INVALID_SUBMISSION_HEADERS',
      retryable: false,
      details: { field: options.token ? 'token' : 'headers' },
      cause,
    });
  }
}

export async function submitWithRetry<T = unknown>(options: SubmitWithRetryOptions): Promise<SubmitWithRetryResult<T>> {
  if (!options.formId.trim()) {
    throw new MoreflowFormError(validationErrorInit('formId', 'formId is required.'));
  }

  const maxAttempts = Math.max(1, Math.floor(options.maxAttempts ?? 3));
  const retryDelayMs = Math.max(0, options.retryDelayMs ?? 250);
  const maxRetryDelayMs = Math.max(retryDelayMs, options.maxRetryDelayMs ?? 30_000);
  const signal = options.signal;
  const sleep = (milliseconds: number) =>
    options.sleep ? options.sleep(milliseconds) : abortableSleep(milliseconds, signal);
  const aborted = (abortSignal: AbortSignal) =>
    new MoreflowFormError(abortedErrorInit('Moreflow form submission was aborted.', abortSignal));
  /** Waits before the next attempt; an abort during the wait ends the submission at once. */
  const waitBeforeRetry = async (attempt: number, retryAfterSeconds?: number) => {
    try {
      await sleep(
        nextRetryDelayMs({ attempt, baseDelayMs: retryDelayMs, maxDelayMs: maxRetryDelayMs, retryAfterSeconds })
      );
    } catch (cause) {
      if (signal?.aborted) throw aborted(signal);
      throw cause;
    }
    if (signal?.aborted) throw aborted(signal);
  };
  const fetchImpl = resolveFetch(options.fetchImpl);
  if (!fetchImpl) throw new MoreflowFormError(fetchUnavailableInit('@moreflow/forms'));
  // Header and bearer-token validation is deterministic. Build it before any
  // idempotency state or retry work so invalid caller input fails immediately.
  const headers = submissionHeaders(options);

  const { tracking: inputTracking, experimentVariants: inputVariants, ...inputFields } = options.input;
  const experimentVariants =
    inputVariants ?? mergeExperimentVariants(formExperimentFor(options.formId), pageExperimentAssignments());
  // The visit the page view's pageview is linked to (docs/website-analytics.md §8.1); absent without a tracker reference.
  const visit = pageVisitReference();
  const inputWithoutTracking = {
    ...inputFields,
    locale: inputFields.locale ?? 'de',
    ...(experimentVariants.length > 0 ? { experimentVariants } : {}),
    ...(visit ? { visit } : {}),
  };
  const explicitTracking = inputTracking;
  const capture = options.trackingCapture;
  const capturedTracking =
    explicitTracking ??
    (acquisitionTrackingConsented(options.acquisitionTracking)
      ? typeof capture === 'function'
        ? capture()
        : captureAcquisitionTracking(capture)
      : captureUrlAcquisitionTracking(typeof capture === 'function' ? undefined : capture?.location));
  const tracking = capturedTracking ? Object.freeze({ ...capturedTracking }) : undefined;
  // Everything except tracking participates in the fingerprint: a changed
  // consent, locale, spam, or formEntryId is a materially different submission and
  // must not replay under the previous idempotency key.
  const fingerprint = {
    formId: options.formId,
    ...inputWithoutTracking,
  };
  const store = createIdempotencyStore({
    storage: options.storage,
    storageKey: `moreflow:idempotency:${options.formId}`,
  });
  // The serialized body is persisted with the attempt so a later call with the
  // same business payload replays the exact same bytes (including the tracking
  // snapshot captured when the attempt was first created).
  // The key travels only as the Idempotency-Key header (moreflow-o5t0ga.8).
  const attempt = await store.prepare(fingerprint, () => JSON.stringify({ ...inputWithoutTracking, tracking }));
  const body = attempt.requestBody ?? JSON.stringify({ ...inputWithoutTracking, tracking });
  const url = `${resolveBaseUrl({ baseUrl: options.baseUrl })}/forms/${encodeURIComponent(options.formId)}/submissions`;
  headers.set('Idempotency-Key', attempt.key);

  for (let retry = 0; retry < maxAttempts; retry += 1) {
    try {
      const response = await fetchImpl(url, {
        method: 'POST',
        headers,
        body,
        ...(signal ? { signal } : {}),
      });
      const shouldRetry = retryableStatus(response.status) && retry < maxAttempts - 1;
      if (shouldRetry) {
        await waitBeforeRetry(retry, parseRetryAfterSeconds(response.headers.get('Retry-After')));
        continue;
      }

      const responseBody = await readResponseBody(response);
      if (response.ok) {
        store.clear();
        // The anonymous conversion: the form id only, sent with or without consent.
        trackWebsiteConversion('form_submitted', { form_id: options.formId });
        return {
          data: responseBody as T,
          response,
          idempotencyKey: attempt.key,
          replayed: response.headers.get('Idempotency-Replayed') === 'true',
        };
      }

      const failure = new MoreflowFormError(
        operationErrorInit({
          responseBody,
          status: response.status,
          fallbackMessage: 'Moreflow form submission failed',
        })
      );
      // A terminal answer needs no byte-exact replay: stop keeping the answers
      // in browser storage, keep only the key for idempotent resubmission.
      if (!failure.retryable) store.forgetRequestBody();
      throw failure;
    } catch (error) {
      if (error instanceof MoreflowFormError) throw error;
      if (signal?.aborted) throw aborted(signal);
      if (retry >= maxAttempts - 1) {
        throw new MoreflowFormError(
          networkErrorInit('Moreflow form submission failed before a response was received.', error)
        );
      }
      await waitBeforeRetry(retry);
    }
  }

  throw new MoreflowFormError({
    message: 'Moreflow form submission exhausted its retry budget.',
    code: 'NETWORK_ERROR',
    retryable: true,
  });
}
