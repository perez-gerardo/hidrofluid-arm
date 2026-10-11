import { FlatCompat } from '@eslint/eslintrc';

// Next 15 + ESLint 9: las reglas de Next (incluye react-hooks) se cargan con FlatCompat
const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

export default [
  { ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts'] },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
];
