// Learn more https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Ensure web output is compatible
config.resolver.sourceExts.push('mjs');

// Enable package exports to properly resolve @noble/hashes and other @dfinity dependencies
// This fixes the "not listed in exports" warning
config.resolver.unstable_enablePackageExports = true;

module.exports = config;
