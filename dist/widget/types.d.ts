import type { AcquisitionTrackingSetting } from '../_internal/acquisition-tracking.js';
import type { CountryCode } from 'libphonenumber-js';
import type { GetPublicFormOptions, PublicFormDefinition, PublicFormSubmissionId } from '../definition';
import type { JsonValue } from '../json';
import type { FormFormality, FormMessageLanguage, FormMessageOverrides } from '../messages';
export type MoreflowFormTheme = 'light' | 'dark' | 'auto';
export interface MoreflowFormReadyEventDetail {
    formId: PublicFormDefinition['formId'];
}
export interface MoreflowFormStepEventDetail extends MoreflowFormReadyEventDetail {
    /** The zero-based step now shown. */
    stepIndex: number;
    stepCount: number;
}
export interface MoreflowFormSubmittedEventDetail extends MoreflowFormReadyEventDetail {
    submissionId: PublicFormSubmissionId | undefined;
    /** Where the form sends the visitor next, when it has a thank-you URL. */
    redirectUrl: string | undefined;
}
export interface MoreflowFormErrorEventDetail extends MoreflowFormReadyEventDetail {
    code: string;
    message: string;
}
export interface MoreflowFormSettings {
    /** Defaults to the form's own language. */
    locale?: FormMessageLanguage | undefined;
    /** German copy with "du" (`'informal'`, the default) or "Sie" (`'formal'`). */
    formality?: FormFormality | undefined;
    /** Defaults to the theme chosen in the form settings. */
    theme?: MoreflowFormTheme | undefined;
    baseUrl?: string | undefined;
    /** Adds a link to your privacy policy below the privacy checkbox. */
    privacyUrl?: string | undefined;
    /** Country for phone numbers typed without a country code. Defaults to the country of the form's account. */
    defaultCountry?: CountryCode | undefined;
    /** Values by component id, for prefilled and hidden fields. */
    initialValues?: Readonly<Record<string, JsonValue | undefined>> | undefined;
    messages?: FormMessageOverrides | undefined;
    /** The visitor's answer in your consent banner; without it no cookie or storage is read for tracking. */
    acquisitionTracking?: AcquisitionTrackingSetting | undefined;
    /** A definition you already loaded, for example on the server. It must belong to `formId`. */
    definition?: PublicFormDefinition | undefined;
    fetchImpl?: typeof fetch | undefined;
    onReady?: ((detail: MoreflowFormReadyEventDetail) => void) | undefined;
    onStep?: ((detail: MoreflowFormStepEventDetail) => void) | undefined;
    onSubmitted?: ((detail: MoreflowFormSubmittedEventDetail) => void) | undefined;
    onError?: ((detail: MoreflowFormErrorEventDetail) => void) | undefined;
}
export type MoreflowFormWidgetOptions = MoreflowFormSettings & Pick<GetPublicFormOptions, 'formId'>;
export interface MoreflowFormWidgetHandle {
    /** Applies changed options. Everything except `theme` and the callbacks reloads the form. */
    update(nextOptions: Partial<MoreflowFormWidgetOptions>): void;
    destroy(): void;
}
export interface MoreflowFormElement extends HTMLElement, MoreflowFormSettings {
    formId?: GetPublicFormOptions['formId'] | undefined;
}
declare global {
    interface HTMLElementTagNameMap {
        'moreflow-form': MoreflowFormElement;
    }
}
