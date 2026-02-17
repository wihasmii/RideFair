module.exports = {
  // Run ESLint with auto-fix on staged TypeScript/TSX files
  '*.{ts,tsx}': [
    'eslint --fix',
    'prettier --write',
  ],
  // Format JSON and Markdown files
  '*.{json,md}': ['prettier --write'],
  // Note: TypeScript check runs on full project (not staged-only)
  // This is handled in the pre-commit hook itself
};
