const config = {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "type-enum": [
      2,
      "always",
      [
        "feat",
        "fix",
        "chore",
        "db",
        "docs",
        "test",
        "refactor",
        "perf",
        "ci",
        "build",
        "style",
        "revert",
      ],
    ],
  },
};

export default config;
