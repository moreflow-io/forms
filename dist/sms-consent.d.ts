import { type PublicFormDefinition, type PublicFormRegularPage } from './definition';
import type { FormMessageLanguage } from './messages';
import type { FormSessionSmsConsent, FormSessionSnapshot } from './session-types';
import type { PublicFormSubmissionInput } from './submission';
/** The unticked SMS checkbox of a US seller at the form's first phone field; null for every other form. */
export declare function smsConsentBox({ smsConsent: offer }: PublicFormDefinition, steps: readonly PublicFormRegularPage[], language: FormMessageLanguage): FormSessionSmsConsent | null;
/** What a submission adds: nothing unless the box was offered and ticked and a number is there. */
export declare function smsConsentInput({ smsConsent: offer }: PublicFormDefinition, { smsConsent: box, values, language }: FormSessionSnapshot): Pick<PublicFormSubmissionInput, 'smsConsent'>;
