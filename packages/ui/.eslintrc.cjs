/** Shared rules from @studio/config; React components run in the browser. */
module.exports = {
  root: true,
  extends: [require.resolve('@studio/config/eslint')],
  parserOptions: { ecmaFeatures: { jsx: true } },
  env: { browser: true },
  ignorePatterns: ['dist/', 'node_modules/'],
};
