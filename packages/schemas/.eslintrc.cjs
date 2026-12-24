/** Shared rules from @studio/config. */
module.exports = {
  root: true,
  extends: [require.resolve('@studio/config/eslint')],
  ignorePatterns: ['dist/', 'node_modules/'],
};
