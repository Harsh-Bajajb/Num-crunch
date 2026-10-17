const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Support .wasm assets required by expo-sqlite on web
config.resolver.assetExts.push('wasm');

module.exports = config;
