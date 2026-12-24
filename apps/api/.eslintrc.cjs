/** Shared rules from @studio/config, plus Jest globals for the specs. */
module.exports = {
  root: true,
  extends: [require.resolve('@studio/config/eslint')],
  parserOptions: { project: false },
  env: { node: true, jest: true },
  ignorePatterns: ['dist/', 'node_modules/'],
};
