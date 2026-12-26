import ts from "typescript-eslint";
export default [
  { ignores: ["node_modules/**", "dist/**", "test-results/**"] },
  {
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: { parser: ts.parser },
    plugins: { "@typescript-eslint": ts.plugin },
    rules: {
      "@typescript-eslint/no-unused-vars": "error",
      "no-unreachable": "error",
      "no-dupe-keys": "error",
    },
  },
];
