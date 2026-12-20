const config = {
  "*.{ts,tsx,js,mjs,mts}": ["prettier --write", "eslint --fix"],
  "*.{json,md,css,yml,yaml}": ["prettier --write"],
};

export default config;
