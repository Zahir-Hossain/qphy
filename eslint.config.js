import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'coverage', 'public', 'docs'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/consistent-type-imports': 'error',

      // src/lib/format.ts puts a U+2009 THIN SPACE between a value and its unit, which
      // is correct scientific typography, not a stray character. Template literals are
      // exempted; an irregular space anywhere else is still an error.
      'no-irregular-whitespace': ['error', { skipTemplates: true }],

      // react-hooks v7 ships the React Compiler rules. `refs` fired 229 times here,
      // essentially all of them on the same shape: reading accumulated simulation
      // state out of a ref during render to draw a readout, e.g.
      //   const cr = revs.current.crossings;
      // That is how every canvas study in this repository is built, and phy does not
      // use the React Compiler, so the rule is measuring something this codebase has
      // deliberately not opted into. Turned off as a mismatch, NOT because it was
      // inconvenient. If the compiler is ever adopted, this is the first thing to
      // re-enable, and it is 229 sites of work.
      'react-hooks/refs': 'off',
      'react-hooks/purity': 'off',        // same rule family, same reason (2 sites)
      'react-hooks/immutability': 'off',  // same (1 site)

      // Real bug classes, left visible as warnings rather than fixed in the same
      // commit that introduces the linter. 52 and 30 sites respectively.
      'react-hooks/exhaustive-deps': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      '@typescript-eslint/no-explicit-any': 'warn',
    },
  },
  {
    // The physics must not depend on the interface. This boundary already held when
    // the linter was added; the rule is here so it cannot quietly stop holding.
    files: ['src/engines/**/*.ts', 'src/gl/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['react', 'react-dom', 'react/*', 'react-dom/*'],
              message: 'src/engines and src/gl are the solvers. They must not depend on React.' },
            { group: ['**/ui/**', '**/app/**', '**/studies/**', '**/atlas/**'],
              message: 'A solver must not import from the interface layer.' },
          ],
        },
      ],
    },
  },
  {
    files: ['tests/**/*.ts', 'scripts/**/*.{ts,mjs}'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
);
