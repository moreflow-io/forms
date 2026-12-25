import { type CountryCode } from 'libphonenumber-js';
/**
 * How a number without "+" or "00" is read. Never fall back to a fixed country,
 * because a wrong one turns the number into a stranger's.
 * - a country: read as a national number of that country.
 * - `unconfirmed`: the seller has not confirmed a country yet. Only German mobile numbers are read, see
 *   {@link readUnconfirmedNationalNumber}.
 * - `international`: refuse it. For stored and provider numbers, which always carry their country.
 */
export type PhoneCountry = CountryCode | 'unconfirmed' | 'international';
export type PhoneNumberCountryOptions = {
    /** Required, because the same digits are a valid number of somebody else in another country. */
    defaultCountry: PhoneCountry;
};
export type NormalizedPhoneNumber = {
    status: 'empty';
} | {
    status: 'valid';
    e164: string;
} | {
    status: 'invalid';
    input: string;
};
/**
 * Normalizes a raw phone number into E.164. National numbers ("0151...")
 * are interpreted against `defaultCountry`; numbers with "+" or "00" never are.
 *
 * Where domestic numbers start with the trunk prefix "0" (DE, AT, CH, GB, …),
 * digits without "+", "00" or a leading "0" that begin with the country's own
 * calling code ("49 152 21322502") are read as international: reading them
 * nationally doubles the code into a different, still valid-looking number
 * (+49 491…). Other bare digits ("170 1234567") keep the national reading.
 * A number that already carries the doubled code ("+49 49 152…") is repaired
 * by {@link withoutDoubledCountryCode}.
 */
export declare function normalizePhoneNumber(raw: string | null | undefined, options: PhoneNumberCountryOptions): NormalizedPhoneNumber;
export declare function normalizePhoneToE164(raw: string | null | undefined, options: PhoneNumberCountryOptions): string | null;
export interface PhoneInputParts {
    /** Detected country, or the default country for national input; undefined for an unrecognized international prefix. */
    country: CountryCode | undefined;
    /** Country calling code without the leading `+` (for example `"49"`). */
    callingCode: string | undefined;
    /** National significant number typed so far (no calling code, no leading zero). */
    nationalNumber: string;
    /** E.164 value once the input is a complete, valid number. */
    e164: string | undefined;
    isValid: boolean;
}
/**
 * Decomposes a (possibly partial) phone input into country, calling code, and
 * national number, for building split country-selector + number inputs without
 * hand-rolled dial-code tables. Accepts `00` international prefixes and
 * numbers with or without a `+`; national input is interpreted against
 * `defaultCountry`.
 */
export declare function describePhoneInput(raw: string | null | undefined, options: PhoneNumberCountryOptions): PhoneInputParts;
/**
 * Builds a `+<callingCode><nationalNumber>` value from a country and the
 * digits of a national number (leading zeros and formatting are stripped) —
 * the inverse of {@link describePhoneInput} for split phone inputs.
 */
export declare function composePhoneNumber(country: CountryCode, nationalNumber: string): string;
/** Country calling code without the leading `+` (for example `countryCallingCode('DE') === '49'`). */
export declare function countryCallingCode(country: CountryCode): string;
