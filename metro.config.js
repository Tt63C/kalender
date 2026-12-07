// Learn more https://docs.expo.io/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Drizzle migrations for expo-sqlite are bundled as .sql files.
// https://orm.drizzle.team/docs/connect-expo-sqlite
config.resolver.sourceExts.push('sql');

module.exports = config;
