import ts from 'typescript-eslint';
export default [
  { ignores: ['**/dist/**', '**/.expo/**', '**/node_modules/**'] },
  ...ts.configs.recommended,
];
