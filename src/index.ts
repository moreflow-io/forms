import type { AcquisitionTrackingSetting } from '@moreflow/sdk-internal/acquisition-tracking';
import {
  captureAcquisitionTracking,
  clearAcquisitionTracking,
  configureAcquisitionTracking,
  createMemoryStorage,
  guardStorage,
  resolveStorage,
  trackingKeys,
} from '@moreflow/tracking';

export { isMoreflowError } from '@moreflow/sdk-internal/errors';
export type {
  AcquisitionTracking,
  AcquisitionTrackingConfig,
  StorageLike,
  TrackingCaptureOptions,
  TrackingKey,
} from '@moreflow/tracking';
export type { CreateFormsClientOptions, FormsClient } from './client';
export { createFormsClient } from './client';
export type {
  GetPublicFormOptions,
  PartitionedFormPages,
  PublicFormAccountId,
  PublicFormSubmissionId,
  PublicFormComponent,
  PublicFormDefinition,
  PublicFormSmsConsent,
  PublicFormSmsConsentText,
  PublicFormFieldMatch,
  PublicFormOption,
  PublicFormPage,
  PublicFormRegularPage,
  PublicFormSettings,
  PublicFormSpamProtection,
  PublicFormThankYouItem,
  PublicFormThankYouPage,
  PublicFormTurnstileProtection,
  VisitorVisibilityOptions,
} from './definition';
export {
  CONSENT_COMPONENT_TYPES,
  DECLINABLE_CONSENT_COMPONENT_TYPES,
  formInputComponents,
  getPublicForm,
  HIDDEN_FIELD_COMPONENT_TYPE,
  hiddenFieldDefaults,
  isComponentVisibleToVisitors,
  normalizePublicFormDefinition,
  PHONE_COMPONENT_TYPES,
  PRESENTATIONAL_COMPONENT_TYPES,
  partitionFormPages,
  phoneVerificationComponents,
  phoneVerificationRequired,
} from './definition';
export type {
  FormErrorCode,
  FormErrorMessageOptions,
  MoreflowClientErrorCode,
  MoreflowErrorRecovery,
} from './error';
export {
  formErrorMessage,
  MoreflowFormError,
  missingFieldIdsFromError,
  serverErrorCode,
  serverErrorMessage,
} from './error';
export type { JsonObject, JsonPrimitive, JsonValue } from './json';
export type {
  FormCopyOptions,
  FormFormality,
  FormMessageLanguage,
  FormMessageOverrides,
  MarketingConsentTextOptions,
  ResolveFormMessageOptions,
} from './messages';
export {
  FORM_MESSAGE_LANGUAGES,
  formMessageCatalogs,
  formMessageId,
  isFormMessageKey,
  marketingConsentText,
  resolveFormMessage,
} from './messages';
export type { NormalizedPhoneNumber, NormalizePhoneNumberOptions, PhoneInputParts } from './phone';
export {
  composePhoneNumber,
  countryCallingCode,
  DEFAULT_PHONE_COUNTRY,
  describePhoneInput,
  normalizePhoneNumber,
  normalizePhoneToE164,
} from './phone';
export type {
  CheckPhoneVerificationOptions,
  PhoneVerificationBotChallengeOptions,
  PhoneVerificationChallenge,
  PhoneVerificationRequestOptions,
  PhoneVerificationResult,
} from './phone-verification';
export { checkPhoneVerification, sendPhoneVerification } from './phone-verification';
export type {
  FormSession,
  FormSessionError,
  FormSessionIssue,
  FormSessionOptions,
  FormSessionPhoneVerification,
  FormSessionPhoneVerificationActions,
  FormSessionResult,
  FormSessionSmsConsent,
  FormSessionSnapshot,
  FormSessionStatus,
  FormSessionTurnstile,
  FormSessionTurnstileActions,
} from './session';
export { createFormSession } from './session';
export type {
  IdempotencyAttempt,
  IdempotencyStore,
  PublicFormSubmissionInput,
  PublicFormTracking,
  SubmitWithRetryOptions,
  SubmitWithRetryResult,
} from './submission';
export {
  createIdempotencyKey,
  createIdempotencyStore,
  fingerprintPayload,
  serializeForFingerprint,
  submitWithRetry,
} from './submission';
export type { MountedTurnstile, TurnstileMountOptions } from './turnstile';
export { mountTurnstile } from './turnstile';
export type { FormValidationCode, FormValidationIssue, FormValidationOptions } from './validation';
export {
  prepareSubmissionData,
  validateComponentValue,
  validateFormPage,
  validateFormValues,
} from './validation';
export type { ValidationMessageOptions } from './validation-messages';
export { validationMessage } from './validation-messages';
export type { AcquisitionTrackingSetting };
export {
  captureAcquisitionTracking,
  clearAcquisitionTracking,
  configureAcquisitionTracking,
  createMemoryStorage,
  guardStorage,
  resolveStorage,
  trackingKeys,
};
