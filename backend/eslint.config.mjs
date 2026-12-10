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
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        ecmaVersion: 2020,
        sourceType: "module",
      },
    },
    plugins: {
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  {
    files: ["src/features/**/*.ts"],
    ignores: ["src/features/**/scripts/**"],
    rules: {
      "no-restricted-syntax": ["error", requireCall],
    },
  },
  {
    files: ["src/features/**/controllers/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@prisma/client",
              importNames: ["PrismaClient"],
              allowTypeImports: false,
              message:
                "Controller de feature não importa PrismaClient. A persistência fica no repositório.",
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      "src/features/**/useCases/**/*.ts",
      "src/features/**/services/**/*.ts",
      "src/features/**/repositories/**/*.ts",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "express",
              allowTypeImports: false,
              message:
                "Use case, service e repositório de feature não importam express.",
            },
          ],
        },
      ],
    },
  },
);
