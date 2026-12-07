const commentsPlugin = {
  rules: {
    'no-section-banner-comments': {
      meta: {
        type: 'problem',
        messages: {
          banner:
            'Remove decorative/restating comments ({{snippet}}). Prefer structure in code/names; keep comments only for non-obvious constraints.',
        },
      },
      create(context) {
        const source = context.sourceCode ?? context.getSourceCode();

        function checkComment(comment) {
          const value = comment.value || '';
          const snippet = value.trim().slice(0, 40);
          if (/──/.test(value)) {
            context.report({ loc: comment.loc, messageId: 'banner', data: { snippet } });
            return;
          }
          // Whole-line labels that just name the next block.
          if (
            comment.type === 'Block' &&
            /^(Header|Summary bar|Search bar|Extra income summary|Income input|CSV Import Modal|Month navigation|Undo toast|Income \/ Expense toggle|Description|Date|Amount|Category — expenses only|Category — click to edit|UPLOAD STEP|REVIEW STEP|DONE STEP)\s*$/i.test(
              value.trim()
            )
          ) {
            context.report({ loc: comment.loc, messageId: 'banner', data: { snippet } });
          }
        }

        return {
          Program() {
            for (const comment of source.getAllComments()) {
              checkComment(comment);
            }
          },
        };
      },
    },
  },
};

export default [
  {
    files: ['src/**/*.{js,jsx}', 'tailwind.config.js'],
    ignores: ['src/**/*.test.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      comments: commentsPlugin,
    },
    rules: {
      'comments/no-section-banner-comments': 'error',
    },
  },
];
