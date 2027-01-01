import js from '@eslint/js';
import ts from 'typescript-eslint';

/** Fails the build when an inner layer imports an outer one. */
const layer = (files, group, message) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns: [{ group, message }] }] },
});
const IO = ['node:*', 'fastify', 'zod', '@sandbox/arm-client'];

export default ts.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '.cache/**',
      'data/**',
      'test-results/**',
      '.claude/**',
      '.impeccable/**',
    ],
  },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { varsIgnorePattern: '^_', argsIgnorePattern: '^_' },
      ],
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'Render text through React so it is escaped.',
        },
      ],
    },
  },
  layer(
    ['packages/{iam-engine,policy-engine,controls}/src/**'],
    [...IO, '**/apps/**'],
    'Engines are pure: no I/O, no frameworks, no app code.',
  ),
  layer(
    ['apps/api/src/domain/**'],
    [...IO, '**/application/**', '**/infrastructure/**', '**/http/**'],
    'The domain depends only on the engines.',
  ),
  layer(
    ['apps/api/src/application/**'],
    [...IO, '**/infrastructure/**', '**/http/**'],
    'Use cases reach the outside world through the ports in interfaces.ts.',
  ),
  layer(
    ['apps/api/src/http/**'],
    ['node:*', '@sandbox/arm-client', '**/infrastructure/**'],
    'HTTP calls use cases, never adapters.',
  ),
  layer(
    ['apps/api/src/infrastructure/**'],
    ['fastify', '**/http/**'],
    'Adapters do not know about HTTP routes.',
  ),
  layer(
    ['apps/web/src/{shared,gateway}/**'],
    ['**/features/**', '**/app/**'],
    'Shared code does not depend on features.',
  ),
  {
    files: ['apps/web/src/{features,shared,app}/**'],
    rules: {
      'no-restricted-globals': ['error', { name: 'fetch', message: 'Use gateway/client.ts.' }],
    },
  },
);
