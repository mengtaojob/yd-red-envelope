import ts from "typescript-eslint";
export default ts.config(
  {
    ignores: [
      "**/artifacts/**",
      "**/types/**",
      "**/dist/**",
      "**/abi/**",
      "**/cache/**",
    ],
  },
  ...ts.configs.recommended,
);
