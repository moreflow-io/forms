import { type NormalizedPhoneNumber, type PhoneInputParts } from './_internal/phone.js';
import type { CountryCode } from 'libphonenumber-js';
export { composePhoneNumber, countryCallingCode, type NormalizedPhoneNumber, type PhoneInputParts, } from './_internal/phone.js';
/**
 * Country the published helpers read national numbers in when the page passes none. Kept because removing it breaks
 * existing embeds; pass `defaultCountry` for every visitor outside Germany.
 */
export declare const DEFAULT_PHONE_COUNTRY: CountryCode;
export type NormalizePhoneNumberOptions = {
    /**
     * Country national numbers are read in. Defaults to Germany, so pass it for forms with visitors elsewhere. `null`
     * when the country is unknown: only numbers with "+" or "00" and German mobile numbers ("0171 …") are accepted.
     */
    defaultCountry?: CountryCode | null | undefined;
};
/** Normalizes a raw phone number into E.164; national numbers are read in `defaultCountry`. */
export declare function normalizePhoneNumber(raw: string | null | undefined, options?: NormalizePhoneNumberOptions): NormalizedPhoneNumber;
/** The E.164 number, or null for empty and invalid input. */
export declare function normalizePhoneToE164(raw: string | null | undefined, options?: NormalizePhoneNumberOptions): string | null;
/** Splits a (possibly partial) phone input into country, calling code and national number. */
export declare function describePhoneInput(raw: string | null | undefined, options?: NormalizePhoneNumberOptions): PhoneInputParts;
