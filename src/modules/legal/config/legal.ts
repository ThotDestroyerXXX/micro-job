/**
 * The terms of service and privacy policy. No imports here: pages, forms, the
 * server and tests share it.
 */

export const OPERATOR = "MicroJob";
export const MINIMUM_AGE = 18;

/**
 * Raise this when either document changes in a way members must agree to.
 * Everyone who agreed to another version is then asked again.
 */
export const TERMS_VERSION = "2026-12-05";
export const TERMS_UPDATED = "5 December 2026";

export const AGREEMENT = `I am ${MINIMUM_AGE} or older and agree to the Terms of Service and the Privacy Policy`;

export const MUST_AGREE = `You must be ${MINIMUM_AGE} or older and agree to the terms to register.`;

export const AGREE_FIRST = "Agree to the updated terms first.";
