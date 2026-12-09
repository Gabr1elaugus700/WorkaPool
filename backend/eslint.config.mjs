import tseslint from "typescript-eslint";

const requireCall = {
  selector: "CallExpression[callee.name='require']",
  message:
    "require() não é permitido em src/features. Passe a dependência pelo construtor.",
};

export default tseslint.config(
  {
    ignores: [
      "src/controllers/**",
      "scripts/**",
      "src/server.ts",
    ],
  },
  {
    files: ["src/features/**/*.ts"],
    ignores: ["src/features/**/scripts/**"],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        ecmaVersion: 2020,
        sourceType: "module",
      },
    },
    rules: {
      "no-restricted-syntax": ["error", requireCall],
    },
  },
);
