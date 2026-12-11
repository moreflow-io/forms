/**
 * JSON with object keys sorted by code unit and `undefined` fields left out, so two
 * equal values serialize to the same string regardless of key order or locale.
 * Used for idempotency fingerprints.
 */
export declare function canonicalJson(value: unknown): string;
