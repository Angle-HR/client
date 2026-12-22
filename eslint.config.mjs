import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'
import eslintConfigPrettier from 'eslint-config-prettier/flat'

// eslint-config-next already enables eslint-plugin-import and eslint-plugin-jsx-a11y.
// This block adds stricter import ordering without re-registering plugins (which would error).
const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    name: 'angle-hr/import-order',
    rules: {
      'import/order': [
        'error',
        {
          groups: [
            'builtin',
            'external',
            'internal',
            'parent',
            'sibling',
            'index',
            'object',
            'type',
          ],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
    },
  },
  {
    name: 'angle-hr/no-raw-html',
    ignores: ['**/__tests__/**', '**/*.test.*'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...[
          "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          "JSXAttribute[name.name='srcDoc']",
          "Property[key.name='dangerouslySetInnerHTML']",
          "Property[key.value='dangerouslySetInnerHTML']",
          'AssignmentExpression[left.property.name=/^(inner|outer)HTML$/]',
          'AssignmentExpression[left.property.value=/^(inner|outer)HTML$/]',
          'CallExpression[callee.property.name=/^(insertAdjacentHTML|setHTMLUnsafe|createContextualFragment)$/]',
          "CallExpression[callee.object.name='document'][callee.property.name=/^write(ln)?$/]",
        ].map((selector) => ({
          selector,
          message: 'HTML can carry scripts. Show it with <SafeHtml> (components/safe-html.tsx).',
        })),
      ],
    },
  },
  {
    // The cleaner and its component, the editor (which cleans what it is given),
    // signatures (cleaned by cleanSignature as they arrive), and two that insert only HTML from this repository.
    name: 'angle-hr/raw-html-allowed',
    files: [
      'lib/safe-html.ts',
      'components/safe-html.tsx',
      'components/ui/textarea/textarea-field.tsx',
      'components/applications/signatures/signature-view.tsx',
      'app/layout.tsx',
      'docs/components/example-frame.tsx',
    ],
    rules: { 'no-restricted-syntax': 'off' },
  },
  eslintConfigPrettier,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'coverage/**',
    'playwright-report/**',
    'test-results/**',
    'next-env.d.ts',
  ]),
])

export default eslintConfig
