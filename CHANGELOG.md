# Changelog

All notable changes to `@moreflow/forms` are documented in this file.

## Unreleased

## 0.12.0

- **Breaking — requires the next minor release:** the minimum Node.js version is 22.12. Node.js 18 and 20 no longer receive security fixes. Browser support is unchanged (moreflow-d28s0o.2).
- The package also loads through `require()`, so CommonJS projects can use it without a dynamic import (moreflow-d28s0o.2).
- Fix: the repository, issue and README links on npm open this package's own repository instead of a missing page (moreflow-d28s0o.1).
- Add a ready-made form: `<moreflow-form form-id="…">` (`@moreflow/forms/widget`, or the script tag `https://api.moreflow.io/public/sdk/forms/widget.js`) and `<MoreflowForm />` (`@moreflow/forms/react`). It renders the latest published version with steps, validation, consent, spam checks, phone verification and the thank-you page, in German and English, and takes `--mf-form-*` CSS properties. The script tag downloads phone number parsing only for forms with a phone field (moreflow-d28s0o.6, moreflow-d28s0o.7).
- `@moreflow/forms/react` is marked as a client module, so a Next.js server component can render `<MoreflowForm />` directly (moreflow-d28s0o.6).
- Fix: `createFormSession`, `useMoreflowForm`, `validateFormValues` and `prepareSubmissionData` read phone numbers without a country code in the country of the account that owns the form (`definition.phoneCountry`, new in `GET /forms/{formId}`) instead of always Germany. Before, a US visitor's "(415) 555-2671" was submitted as a German number. Pass `defaultCountry` to override it. While the account has no confirmed country, only numbers with "+" or "00" and German mobile numbers ("0171 …") are accepted; `defaultCountry: null` asks for the same.
- `normalizePhoneNumber`, `normalizePhoneToE164`, `describePhoneInput`, `validateComponentValue`, `validateFormPage`, `sendPhoneVerification` and `checkPhoneVerification` do not know the form's account and still default to Germany: pass `defaultCountry` (for example `definition.phoneCountry`) when visitors are elsewhere.
- Fix: a number written with "00" is read as international in every country.
- Fix: when the server refuses the SMS proof of a phone number, `formErrorMessage`, `createFormSession`, `useMoreflowForm` and the ready-made form say that the code is invalid, already used or expired instead of "Please fill in all required fields." The error `code` stays `VALIDATION_ERROR`. Override the text with `messages.errors.INVALID_VERIFICATION_PROOF`, `VERIFICATION_PROOF_REPLAYED` or `VERIFICATION_PROOF_EXPIRED`; without one, your `VALIDATION_ERROR` text is still used (moreflow-d28s0o.8).
- Sellers in the US: a form that asks for a phone number can come with an optional, unticked SMS consent checkbox (`definition.smsConsent`). The ready-made form shows it; custom embeds render `snapshot.smsConsent` and report it with `session.setSmsConsent`, or pass `input.smsConsent` to `submitWithRetry`. Forms of other sellers are unchanged (moreflow-hkjfeq.64).

## 0.11.2

- **Changed response:** `POST /forms/{formId}/submissions` answers with an acknowledgement instead of the stored submission: `id`, `formId`, `status` (always `"accepted"`), `submittedAt` and `testMode`. It is the same for every stored submission, so it no longer reports spam screening, the stored answers, tracking values or processing state; `result.submission` from `createFormSession`, `useMoreflowForm` and `submitWithRetry` carries these five fields. Earlier versions keep working, they only read `id`. The helpers no longer call the tracker's `identify` after a submission, because the response carries no contact id (moreflow-7mqvty).

## 0.11.1

- **Required for forms with SMS phone verification:** Moreflow now refuses a submission whose `verifyPhone` field has a value unless it carries the visitor's approved proof as `phoneVerification.challengeId`; it answers `VALIDATION_ERROR` with `details.phoneVerification` `required`, `replayed` (already spent by a submission) or `expired` (checked over 30 minutes ago), and sends codes only for a form that verifies a phone field. `createFormSession` and `useMoreflowForm` send the proof of the number they verified and ask for a new code when the server refuses it; callers of `submitWithRetry` pass `input.phoneVerification` themselves (moreflow-gvhnu8).
- Add the `hidden` field type for values the page sets but never shows (calculator and scorecard outputs, embed context): `HIDDEN_FIELD_COMPONENT_TYPE`, `hiddenFieldDefaults(definition)` and the component's optional `defaultValue`. Set the value with `session.setValue`; it submits like any input, including CRM field mapping and automation variables (moreflow-md123f.1).
- Fix: an abort during the wait between submission retries ends the submission at once with the aborted error, and a `Retry-After` HTTP date is honoured as well as a number of seconds (moreflow-jzi998.18).
- Fix: the submission's idempotency fingerprint orders keys by code unit instead of the runtime locale, so the same submission gets the same fingerprint on every device (moreflow-jzi998.18).
- `trackExposure(experiment, formId?)` records a form experiment exposure once per page view (moreflow-jzi998.18).
- Docs: README links point to the developer docs pages (for example `docs.moreflow.io/api/sdks`) instead of the retired one-page `docs.moreflow.io/#…` anchors (moreflow-rgpflh).

## 0.11.0

- **Breaking — requires the next minor release:** spam protection asks a suspicious visitor to prove they are human instead of rejecting them. The `SPAM_REJECTED` error code is gone: the server no longer rejects a filled honeypot. In the new default mode `challenge` (added to `spamProtection.turnstile.mode`), a submission with a filled honeypot gets `ANTI_SPAM_CHALLENGE_REQUIRED` with `details.siteKey`, the visitor solves one Turnstile check, and the submission is sent again with the token. Requests that do not declare `spam.challengeSupported: true` are stored as suspected spam for review instead, so no lead is lost.
- `createFormSession` and `useMoreflowForm` send `spam.challengeSupported: true` and run the challenge themselves: `state.turnstile.challenge` turns `true`, `state.turnstile.enabled` turns `true` with the server's site key, and `submit()` resolves once the resubmission finished. If the page mounts no container within 1.5 s, the session shows the check in its own overlay. If the widget fails, the session resubmits without challenge support so the entry is kept for review.
- `session.turnstile.mount` renders the current site key (the challenge's, during a challenge) instead of the one from the definition.
- Migration: render the honeypot inside `<div hidden inert aria-hidden="true">` instead of off-screen (Android autofill fills focusable inputs named `website`), and render your Turnstile container whenever `state.turnstile.enabled` is `true`, not only on the last step (or rely on the automatic overlay). Remove handling of `SPAM_REJECTED`; handle `ANTI_SPAM_CHALLENGE_REQUIRED` if you call `submitWithRetry` directly.

## 0.10.1

- The required privacy checkbox (`forms_privacy_consent_label`) shows the counsel-approved acknowledgement "I acknowledge that {companyName} processes my details to handle my request or booking (see privacy policy)." (German: "Ich habe zur Kenntnis genommen, …") instead of the former agreement wording, matching the hosted form (moreflow-2xe2o.5.11). It records no consent; the marketing consent text is unchanged.

- The helpers call unversioned API paths (`/forms/{formId}`, `/forms/{formId}/submissions`, `/forms/{formId}/phone-verification`, `/security/operation-challenge`) instead of `/v1/...` (moreflow-o5t0ga.33). The server has retired the `/v1` prefix and answers `410` for it, so this release is required: every older version gets `410` responses until it is updated.

- Fix: the script-tag bundle includes the `@moreflow/tracking` fix that keeps acquisition values stored by an earlier version (a record without a capture time, or one kept in `sessionStorage` before 0.3.0), so a submission after the upgrade still carries the visitor's earlier campaign and ad click ids. The npm module receives the fix through its `@moreflow/tracking` range.

## 0.10.0

- Submissions send their key only as the `Idempotency-Key` header (no longer also as `idempotencyKey` in the body), as the v1 re-freeze of the moreflow API requires. Embeds pinned to an older version keep working: the API still accepts the body copy for now.
- `definition.settings` carries the render settings in lowerCamelCase only, as `GET /v1/forms/{formId}` now returns them (`metaPixelId`, `metaEventFormStarted`, `metaEventFormSubmitted`, `tiktokPixelId`, `tiktokEventFormSubmitted`, `openAiPixelId`); the legacy `thank_you_page_url` key is no longer returned or read, `thankYouPageUrl` is the one redirect setting.

- **Breaking — requires the next minor release:** German visitor copy addresses the visitor with "du" by default. `validationMessage`, `formErrorMessage`, `createFormSession`, `useMoreflowForm` and `createFormsClient` return the "du" texts when `formality` is unset; pass `formality: 'formal'` to keep the previous "Sie" texts. `formality: 'informal'` behaves as before.
- Without tracking consent, a submission also sends OpenAI Ads' (ChatGPT Ads) click reference `oppref` from the current page URL, like the other ad click ids.
- Phone numbers: bare digits with the German calling code typed twice ("494915221322502") are repaired like "+49 49 152…", instead of becoming a valid-looking Leer (0491) number.
- Each successful submission records one anonymous conversion through the analytics tracker's `track`, when the tracker is present: `form_submitted` (`form_id`) for forms, `booking_created` (`meeting_type_id`) for bookings, `chatbot_lead_created` (`chatbot_id`) for the send that creates the lead. Only the surface id is sent: no contact id, email or text, with or without consent.
- With tracking consent, the capture follows `@moreflow/tracking`'s next minor defaults once this package depends on it: the first and last touch are kept in `localStorage` for 90 days instead of `sessionStorage` for the tab, and the last touch (the latest campaign) is sent, so a submission in a later visit still carries the ad click id of an earlier visit. Restore the previous behaviour with `configureAcquisitionTracking({ persistence: 'session', model: 'first-touch', ttlDays: 0 })`.
- **Breaking — requires the next minor release:** without tracking consent, `submitWithRetry`, `createFormSession`, `useMoreflowForm` and `createFormsClient` now send the UTM parameters, Google campaign parameters (`gad_campaignid`, `gad_source`) and ad click ids (`gclid`, `gbraid`, `wbraid`, `fbclid`, `ttclid`) of the current page URL as `tracking`, instead of nothing. This path reads no cookies, referrer or user agent and writes no browser storage. `acquisitionTracking` keeps its type and stays the consent switch: with `true` (or a function returning `true`) the full capture runs as before and now also reads TikTok's `_ttp` cookie. `input.tracking` still replaces any capture.
- Phone verification sends solve the declared operation challenge through an API-hosted frame when enforcement is enabled, with fresh action-bound proof on every send/resend and one retry after a definitive challenge refusal. Disabled calls add zero requests. Sessions and clients share enforcement discovery per page; headless integrations can supply `getChallengeToken`, `challengeBaseUrl` and `challengeTitle`. OTP checks and the form-owned submission widget's off/flag/require policy remain unchanged.

## 0.9.2

- Phone numbers: a number that carries the German calling code twice ("+49 49 152…") is repaired, and bare digits that begin with the form country's own calling code ("49 152 21322502") are read as international instead of national. Other bare digits ("170 1234567") keep the national reading.

## 0.9.1

- `GET /v1/forms/{formId}` now returns only what rendering needs: no client-field mapping, and components without mapping hints, editor-only flags or other stored keys. `definition.fieldMatching` is `[]` from current servers, `component.importAs` is deprecated and undefined, and `component.raw` holds the returned render keys only. moreflow maps every submission from the stored published form and ignores a sent `fieldMatching`, so drop it from `submitWithRetry` input; sending it stays harmless, and older responses that still carry a mapping are read as before.
- `createFormSession` maps a server `VALIDATION_ERROR` naming a consent box (`privacy_policy`, `privacy_checkbox`, `tracking_consent`, `marketing_consent`) to `CONSENT_REQUIRED` with the localized consent message, the same code local validation uses. Other named fields keep `REQUIRED`. Forms that remapped these issues at display time can drop that workaround.
- Add `typesVersions` so the `@moreflow/forms/react` types resolve under `moduleResolution: "node"` (node10) as well as `node16` and `bundler`; before, consumers on node10 got TS2307 and had to switch to `bundler`.

## 0.9.0

- **Breaking:** `tracking_consent` and `marketing_consent` boxes keep the `required` flag the account sets instead of normalizing to `required: false`. A required box left unticked is reported as `CONSENT_REQUIRED` by `validateComponentValue`, `validateFormPage`, `validateFormValues` and `createFormSession`, and moreflow rejects the submission with `VALIDATION_ERROR` naming it in `missingFieldIds`. Optional boxes behave as before, and a box hidden from visitors (tracking consent without `checkboxText`, marketing consent without a company name) never blocks.
  Upgrade steps:
  1. Rename `OPTIONAL_CONSENT_COMPONENT_TYPES` to `DECLINABLE_CONSENT_COMPONENT_TYPES`; the set and its use (submit an explicit `false` for an untouched box) are unchanged.
  2. Show the validation message for consent boxes the same way as for a required `privacy_policy` box.
- The default `forms.types.marketing_consent` label drops "(optional)".

## 0.8.0

- **Breaking — requires the next minor release:** replace `trackingOptions` with `trackingCapture` for capture options. Replace session/submission option `tracking: values` with `trackingCapture: () => values`, or `tracking: callback` with `trackingCapture: callback`, and enable `acquisitionTracking`. Capture overrides now always obey the consent gate; explicit payload `input.tracking` remains independent. No old option aliases remain.
- Add optional `createFormsClient({ baseUrl, acquisitionTracking, trackingCapture, fetchImpl, ...sessionDefaults })` to bind shared defaults for loading definitions, creating sessions, submitting, and phone verification. Per-call helpers remain available.

- Export `isMoreflowError(error)` using the shared `Symbol.for('moreflow.error')` brand. Migrate catch handlers that need common fields across separately bundled public SDKs from package-specific `instanceof` checks to this guard. Package-specific error classes remain available; document the common error table, now also used by `@moreflow/api`.

- Breaking: the `acquisitionTracking` capture no longer uses the `storage` option, which now holds only the idempotency record. Use `trackingCapture` for the capture; unset fields follow `configureAcquisitionTracking()` from `@moreflow/tracking`, so the form submits the same landing values the page captured. Re-export `configureAcquisitionTracking`, `clearAcquisitionTracking` and the `AcquisitionTrackingConfig` type.
- Captured landing values stay stable across route changes, and server-side calls no longer share stored values between requests (fixed in `@moreflow/tracking`, which the browser build bundles).
- Add `createFormSession(definition, options)`, a framework-agnostic store (`getSnapshot`/`subscribe`) that runs a whole custom form: wizard steps with `next`/`back`, values, localized validation issues with a focus target, `submit` with idempotent retries, honeypot and Turnstile wiring (`turnstile.mount`, `turnstile.setToken`), the thank-you page or a validated redirect URL, and `reset`. When a phone field requires verification, `submit` texts the code itself; `phoneVerification.sendCode`, `setCode`, `verify` (which continues the submission), `resend` and `changeNumber` drive the code step. Untouched optional consent boxes submit an explicit `false`, a server `VALIDATION_ERROR` marks the fields it names, and `ANTI_SPAM_INVALID` resets the Turnstile token.
- Add the optional `@moreflow/forms/react` entry with `useMoreflowForm`, which loads the form (or takes a definition), creates the session and re-renders through `useSyncExternalStore`. React is an optional peer dependency (`>=18`) and is not part of the core `@moreflow/forms` bundle or the browser build; the ESM build now shares code between both entries through `dist/chunks/`.
- `normalizePublicFormDefinition` and `getPublicForm` expose `definition.companyName` (the tenant brand display name moreflow evidences marketing consent with) and `definition.language` (the account's default form language), which `GET /v1/forms/{formId}` now returns. `partitionFormPages`, `formInputComponents`, `phoneVerificationComponents`, `validateFormValues` and `prepareSubmissionData` default their `companyName` to `definition.companyName`, so a `marketing_consent` box shows without passing the name yourself; an explicit `companyName` still wins.
- `definition.settings` is typed as `PublicFormSettings`: `submitButtonText`, `continueButtonText` and `thankYouPageUrl` (also read from the legacy `thank_you_page_url`) are strings when set; non-string values of those keys are dropped. Other settings pass through unchanged.
- `formErrorMessage(error, { language, formality, messages, fallback })` returns visitor-facing German or English copy for every `FormErrorCode` instead of the server's English developer text. `formErrorMessage(error)` and `formErrorMessage(error, fallback)` keep their previous behavior.
- Add `formality` (`'formal'` "Sie", the default, or `'informal'` "du") and a `messages` override map (`forms`, `validation`, `errors`) shared by `resolveFormMessage`, `validationMessage`, `formErrorMessage` and `createFormSession`. Export the `FormCopyOptions`, `FormFormality`, `FormMessageOverrides`, `FormErrorMessageOptions`, `PublicFormSettings` and `FormSession*` types.
- **Breaking:** a `marketing_consent` box is hidden without a non-blank company name. Helpers that take a definition use `definition.companyName` automatically; standalone component and page helpers need `{ companyName }`. Without a name, the helpers leave the box out and drop any value for it. The `privacy_policy` checkbox no longer stands for marketing consent either: its default text lost the offers sentence and it records no consent.
  Upgrade steps:
  1. Use the `companyName` returned with the form definition (your company profile name in moreflow, exactly as the hosted form shows it). `createFormSession` and helpers that take a definition use it automatically. Pass `{ companyName }` explicitly to `validateFormPage`, `validateComponentValue` and `isComponentVisibleToVisitors`, or when using a definition from an older server that does not return the name.
  2. Render `marketing_consent` as an optional, unticked checkbox with the text from `marketingConsentText({ companyName, language })`.
  3. Send the `language` you rendered with as `input.locale` in `submitWithRetry`.
  4. If you treated a ticked `privacy_policy` box as a newsletter opt-in, stop: only `marketing_consent` records marketing email consent.
- Drop the "further offers" sentence from the default `forms.privacy.consentLabel` copy (de/en). The required `privacy_policy` checkbox acknowledges the privacy notice and no longer implies marketing consent.
- Add the `marketing_consent` component type: the only form field that records marketing email consent. It is always optional and unticked, never yields `CONSENT_REQUIRED` even when a definition marks it required, and normalizes to `required: false`. Its text is moreflow's marketing wording naming the company, returned by the new `marketingConsentText({ companyName, language })` helper (`public_marketing_consent_label`, de/en).
- `isComponentVisibleToVisitors`, `partitionFormPages`, `formInputComponents`, the validation helpers and `prepareSubmissionData` take an optional `companyName`; without a non-blank company name a `marketing_consent` box is hidden and any value for it is dropped.
- Add `input.locale` (`'de'` or `'en'`) to `submitWithRetry`, defaulting to `'de'` like `resolveFormMessage`. moreflow rebuilds the shown marketing text in this locale to evidence the consent, so pass the language you rendered with. The locale is part of the idempotency fingerprint.
- Export `OPTIONAL_CONSENT_COMPONENT_TYPES`, `VisitorVisibilityOptions` and `MarketingConsentTextOptions`, and add the default labels for the tracking and marketing consent fields to `formMessageCatalogs`.
- **Breaking:** `baseUrl` now defaults to `https://api.moreflow.io` in `submitWithRetry`, `getPublicForm`, `sendPhoneVerification` and `checkPhoneVerification`. Previously it defaulted to `''` (the page's own origin). Pass `baseUrl: ''` to keep posting through a same-origin proxy.
- **Breaking:** an aborted request throws `MoreflowFormError` with code `ABORTED` (not retryable) instead of rethrowing the fetch `AbortError`.
- `MoreflowFormError` has the same shape as the `@moreflow/chatbots` and `@moreflow/meetings` errors: `code` (now always set, `REQUEST_FAILED` when the server sent none), `message`, `retryable`, typed `recovery: { operation, args }`, `details` (the server's context, `{}` when none), `status`, `requestId` and `responseBody`. A `VALIDATION_ERROR` submission exposes the missing required fields in `details.missingFieldIds`; `missingFieldIdsFromError(error)` reads them.
- `FormErrorCode` lists the codes the SDK and the public form endpoints return. Network failures carry `NETWORK_ERROR`.
- `submitWithRetry` retries HTTP 408 like the other SDKs, and failures the server marks retryable are `retryable`.
- Missing arguments, a missing `fetch` and Turnstile load failures throw `MoreflowFormError` (`VALIDATION_ERROR`, `FETCH_UNAVAILABLE`, `TURNSTILE_UNAVAILABLE`) instead of a plain `Error`. `createIdempotencyKey` no longer throws without Web Crypto; it falls back to a non-cryptographic id.
- Add `validationMessage(issue, { language })`, the German or English text for a validation issue. `FormValidationIssue.message` stays English.
- The README error example no longer checks `CLIENT_NO_EMAIL`, a code forms never returns.
- Breaking: `submitWithRetry` no longer captures acquisition tracking on its own. Pass `acquisitionTracking: true`, or a function that returns `true` once the visitor consented, to capture UTM parameters, ad click ids and Meta's `_fbp`/`_fbc` cookies when no `tracking` is given. Reading those cookies and writing `sessionStorage` needs consent in the EU. Explicit `tracking` values are still sent as given, and a submission without tracking omits the `tracking` field. Export the `AcquisitionTrackingSetting` type. The same option exists on `@moreflow/chatbots` and `@moreflow/meetings`.
- README: browser examples no longer pass an API token (the public form endpoints accept anonymous requests from allowed domains) and warn against tokens in page source; add a setup step for the form's allowed domains, a table of server error codes, and a stored-data table.

## 0.7.0

- **Breaking:** the public form API no longer emits the legacy `isRequired` component flag, only `required`. Code that read `isRequired` from the raw `GET /v1/forms/{formId}` response or from `component.raw` now sees `undefined` and treats every field as optional.
  Upgrade steps:
  1. Read the normalized `component.required` from `getPublicForm` or `normalizePublicFormDefinition`; it still falls back to `isRequired` for definitions in the legacy shape.
  2. Remove reads of `raw.isRequired` and of `isRequired` in hand-written response parsing.
- Read the clean v1 public form resource in `getPublicForm` and `normalizePublicFormDefinition`: the form `id`, `name`, `accountId`, `honeypotField`, `spamProtection` at the root, and the published `version` with camelCase `fieldMatching`. The v1 field is preferred whenever both shapes are present.
- Keep reading the legacy production shape as a fallback until every embed is upgraded: `record.data.config.current_version`, `record.id`, `record.accountId`, `record.data.name`, and the snake_case `field_matching` alias still normalize to the same `PublicFormDefinition`.
- Read the v1 form field flag `required` first and fall back to the legacy `isRequired` key, so both persisted component shapes normalize to `required: boolean`. The public API now emits only `required`; `raw` still carries the original component object.
- Add the `tracking_consent` component type for email tracking consent. It is always optional and never yields `CONSENT_REQUIRED`, even when a definition marks it required. While its account-authored `checkboxText` is empty it is hidden from visitors (`isComponentVisibleToVisitors`), and `partitionFormPages`, `formInputComponents`, validation and `prepareSubmissionData` skip it.
- Remove the unused dialog-button message from the default form catalogs.
  Customer-owned forms continue to use the public API; the legacy iframe SDK
  has been retired in moreflow.

## 0.6.0

- Document stable form-scoped image URLs returned by the public API for custom embeds.
- Export PublicFormAccountId and use it for PublicFormDefinition.accountId so account IDs retain their semantic type in TypeScript consumers.
- Rebuild the browser, ESM, and declaration bundles with the current package tooling.

## 0.5.0

- Add optional `mountTurnstile` browser mounting with reset and destroy controls, and expose public Turnstile configuration in form definitions.
- Expose the form honeypot field and retain spam inputs in idempotent submission payloads.

## 0.4.0

- Add `getPublicForm` and `normalizePublicFormDefinition`: load a published form (`GET /api/v1/forms/{formId}`) as one canonical, typed `PublicFormDefinition`. The normalizer absorbs every historical response shape — the top-level `version`, the legacy `record.data.config.current_version` copy, snake_case `field_matching`, string options, the `required`/`isRequired` duality — and prefers the candidate whose thank-you page still carries its content props. Load failures throw `MoreflowFormError` with the server's navigational code (`FORM_NOT_FOUND`, `FORM_RETIRED`, `FORM_UNPUBLISHED`, `INVALID_FORM_DEFINITION`).
- Add definition helpers: `partitionFormPages`, `formInputComponents`, `phoneVerificationComponents`, and `phoneVerificationRequired`, so custom embeds can detect `verifyPhone` fields instead of silently skipping verification.
- Add `validateComponentValue`, `validateFormPage`, and `validateFormValues` with structured issue codes (`REQUIRED`, `INVALID_EMAIL`, `INVALID_PHONE_NUMBER`, `CONSENT_REQUIRED`, `INCOMPLETE_ADDRESS`) matching the hosted renderer's rules, with full libphonenumber phone validation.
- Add `prepareSubmissionData`: normalizes phone fields to E.164, drops empty phones and `undefined` entries before `submitWithRetry`.
- Add `resolveFormMessage`, `isFormMessageKey`, `formMessageId`, and the `formMessageCatalogs` (de/en) so embeds can render moreflow's default `forms.*` label keys without private translation tables.
- Add `describePhoneInput`, `composePhoneNumber`, and `countryCallingCode` for split country-selector + number inputs without hand-rolled dial-code tables.
- Add `formErrorMessage`, `serverErrorCode`, and `serverErrorMessage`; `submitWithRetry` errors now prefer the server's human-readable message and also read route-level `{ code, message }` bodies, matching the phone-verification helpers.

## 0.3.0

- Add `sendPhoneVerification` and `checkPhoneVerification` for forms whose phone field requires verification (`verifyPhone`). They drive the public `PUT`/`POST /api/v1/forms/{formId}/phone-verification` endpoints, normalize the input to E.164 before sending, and surface server failures as `MoreflowFormError` with the navigational code (`INVALID_VERIFICATION_CODE`, `VERIFICATION_PROOF_EXPIRED`, `VERIFICATION_PROOF_REPLAYED`, `INVALID_VERIFICATION_PROOF`, `PROVIDER_ERROR`).
- Neither helper retries by itself — every send is a real SMS — but errors carry `retryable` so callers can offer a resend.

## 0.2.1

- Extract acquisition tracking into `@moreflow/tracking` while preserving all existing forms tracking exports and the `PublicFormTracking` type alias.
- Keep the browser bundle self-contained while the ESM build resolves `@moreflow/tracking` as a package dependency.

## 0.2.0

- Add `token` and `headers` options to `submitWithRetry` for authenticated cross-origin form submissions.
- Send the configured authorization and custom headers on initial attempts, retries, and idempotent-body replays.
- Ship a self-contained `dist/browser.js` classic IIFE for script-tag embeds, exposed as `window.MoreflowForms`.
