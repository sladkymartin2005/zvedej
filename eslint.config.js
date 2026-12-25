// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    rules: {
      // import ze společného balíčku přidá do aplikace všech 19 sad ikon (přes 3 MB písem navíc)
      'no-restricted-imports': [
        'error',
        { paths: [{ name: '@expo/vector-icons', message: "Použij import Ionicons from '@expo/vector-icons/Ionicons'." }] },
      ],
    },
  },
]);
