import {
  describePhoneInput as describePhoneInputInCountry,
  type NormalizedPhoneNumber,
  normalizePhoneNumber as normalizePhoneNumberInCountry,
  normalizePhoneToE164 as normalizePhoneToE164InCountry,
  type PhoneInputParts,
} from '@moreflow/sdk-internal/phone';
import type { CountryCode } from 'libphonenumber-js';
export {
  composePhoneNumber,
  countryCallingCode,
  type NormalizedPhoneNumber,
  type PhoneInputParts,
} from '@moreflow/sdk-internal/phone';

/**
 * Country the published helpers read national numbers in when the page passes none. Kept because removing it breaks
 * existing embeds; pass `defaultCountry` for every visitor outside Germany.
 */
export const DEFAULT_PHONE_COUNTRY: CountryCode = 'DE';

export type NormalizePhoneNumberOptions = {
  /**
   * Country national numbers are read in. Defaults to Germany, so pass it for forms with visitors elsewhere. `null`
   * when the country is unknown: only numbers with "+" or "00" and German mobile numbers ("0171 …") are accepted.
   */
  defaultCountry?: CountryCode | null | undefined;
};

function inCountry(options: NormalizePhoneNumberOptions) {
  if (options.defaultCountry === null) return { defaultCountry: 'unconfirmed' as const };
  return { defaultCountry: options.defaultCountry ?? DEFAULT_PHONE_COUNTRY };
}

/** Normalizes a raw phone number into E.164; national numbers are read in `defaultCountry`. */
export function normalizePhoneNumber(
  raw: string | null | undefined,
  options: NormalizePhoneNumberOptions = {}
): NormalizedPhoneNumber {
  return normalizePhoneNumberInCountry(raw, inCountry(options));
}

/** The E.164 number, or null for empty and invalid input. */
export function normalizePhoneToE164(
  raw: string | null | undefined,
  options: NormalizePhoneNumberOptions = {}
): string | null {
  return normalizePhoneToE164InCountry(raw, inCountry(options));
}

/** Splits a (possibly partial) phone input into country, calling code and national number. */
export function describePhoneInput(
  raw: string | null | undefined,
  options: NormalizePhoneNumberOptions = {}
): PhoneInputParts {
  return describePhoneInputInCountry(raw, inCountry(options));
}
