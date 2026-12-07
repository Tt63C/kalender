// Config plugin: removes every entitlement that a free Apple ID cannot sign (PROMPT.md §2, §9).
// Free "Personal Team" provisioning has no push (APNs), App Groups, iCloud, Sign in with Apple
// or Associated Domains; an app requesting any of them fails to install via Sideloadly/SideStore.
//
// Mods registered later run first, so this plugin must be the FIRST entry of `plugins`
// in app.config.ts to run LAST and catch entitlements added by other plugins (e.g. expo-notifications).
// scripts/check-entitlements.mjs verifies the result after `expo prebuild` in CI.
const { withEntitlementsPlist } = require('expo/config-plugins');

/** Exact entitlement keys that must never be present. */
const FORBIDDEN_ENTITLEMENTS = [
  'aps-environment',
  'com.apple.developer.aps-environment',
  'com.apple.security.application-groups',
  'com.apple.developer.applesignin',
  'com.apple.developer.associated-domains',
  'com.apple.developer.icloud-container-identifiers',
  'com.apple.developer.icloud-container-development-container-identifiers',
  'com.apple.developer.icloud-container-environment',
  'com.apple.developer.icloud-services',
  'com.apple.developer.ubiquity-container-identifiers',
  'com.apple.developer.ubiquity-kvstore-identifier',
];

/** Prefixes that cover current and future iCloud entitlement keys. */
const FORBIDDEN_PREFIXES = ['com.apple.developer.icloud', 'com.apple.developer.ubiquity'];

/** @param {string} key */
function isForbiddenEntitlement(key) {
  return FORBIDDEN_ENTITLEMENTS.includes(key) || FORBIDDEN_PREFIXES.some((p) => key.startsWith(p));
}

/**
 * Removes forbidden keys in place.
 * @param {Record<string, unknown>} entitlements
 * @returns {string[]} the removed keys
 */
function stripForbiddenEntitlements(entitlements) {
  const removed = Object.keys(entitlements).filter(isForbiddenEntitlement);
  for (const key of removed) delete entitlements[key];
  return removed;
}

/** @type {import('expo/config-plugins').ConfigPlugin} */
const withFreeAccountEntitlements = (config) =>
  withEntitlementsPlist(config, (cfg) => {
    const removed = stripForbiddenEntitlements(cfg.modResults);
    if (removed.length > 0) {
      console.warn(
        `[withFreeAccountEntitlements] removed entitlements not available to free Apple IDs: ${removed.join(', ')}`,
      );
    }
    return cfg;
  });

module.exports = withFreeAccountEntitlements;
module.exports.FORBIDDEN_ENTITLEMENTS = FORBIDDEN_ENTITLEMENTS;
module.exports.FORBIDDEN_PREFIXES = FORBIDDEN_PREFIXES;
module.exports.isForbiddenEntitlement = isForbiddenEntitlement;
module.exports.stripForbiddenEntitlements = stripForbiddenEntitlements;
