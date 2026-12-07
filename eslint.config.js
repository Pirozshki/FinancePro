function classNameLiterals(node) {
  if (!node) return [];
  if (node.type === 'Literal' && typeof node.value === 'string') {
    return [{ node, value: node.value }];
  }
  if (node.type === 'TemplateLiteral') {
    return node.quasis.map((quasi) => ({ node: quasi, value: quasi.value.cooked || '' }));
  }
  if (node.type === 'JSXExpressionContainer') {
    return classNameLiterals(node.expression);
  }
  if (node.type === 'BinaryExpression' && node.operator === '+') {
    return [...classNameLiterals(node.left), ...classNameLiterals(node.right)];
  }
  if (node.type === 'ConditionalExpression') {
    return [...classNameLiterals(node.consequent), ...classNameLiterals(node.alternate)];
  }
  if (node.type === 'LogicalExpression') {
    return [...classNameLiterals(node.left), ...classNameLiterals(node.right)];
  }
  return [];
}

const a11yPlugin = {
  rules: {
    'no-micro-type': {
      meta: {
        type: 'problem',
        messages: {
          microType:
            'Do not use {{token}} — keep body/UI text at text-xs (12px) or larger (WCAG / DESIGN_REVIEW regression from d1060c4→235d6b3).',
        },
      },
      create(context) {
        return {
          JSXAttribute(node) {
            if (node.name?.name !== 'className') return;
            for (const { node: lit, value } of classNameLiterals(node.value)) {
              const match = value.match(/text-\[(?:9|10)px\]/);
              if (match) {
                context.report({ node: lit, messageId: 'microType', data: { token: match[0] } });
              }
            }
          },
        };
      },
    },
    'no-outline-none-without-focus-visible': {
      meta: {
        type: 'problem',
        messages: {
          outlineNone:
            'Do not use focus:outline-none — rely on global *:focus-visible styles in index.css (a11y regression from d1060c4→235d6b3).',
        },
      },
      create(context) {
        return {
          JSXAttribute(node) {
            if (node.name?.name !== 'className') return;
            for (const { node: lit, value } of classNameLiterals(node.value)) {
              if (/\bfocus:outline-none\b/.test(value)) {
                context.report({ node: lit, messageId: 'outlineNone' });
              }
            }
          },
        };
      },
    },
    'no-hover-only-destructive': {
      meta: {
        type: 'problem',
        messages: {
          hoverOnly:
            'Destructive controls must stay visible — replace opacity-0 group-hover:opacity-100 with a visible baseline (e.g. opacity-40) so keyboard/touch users can find delete.',
        },
      },
      create(context) {
        return {
          JSXAttribute(node) {
            if (node.name?.name !== 'className') return;
            for (const { node: lit, value } of classNameLiterals(node.value)) {
              if (/\bopacity-0\b/.test(value) && /\bgroup-hover:opacity-100\b/.test(value)) {
                context.report({ node: lit, messageId: 'hoverOnly' });
              }
            }
          },
        };
      },
    },
    'no-low-contrast-label-opacity': {
      meta: {
        type: 'problem',
        messages: {
          lowContrast:
            'Do not use {{token}} on text — low-opacity labels fail contrast; use text-[--text-muted] / text-[--text-faint] tokens instead.',
        },
      },
      create(context) {
        return {
          JSXAttribute(node) {
            if (node.name?.name !== 'className') return;
            for (const { node: lit, value } of classNameLiterals(node.value)) {
              const match = value.match(/\bopacity-(?:20|30|40)\b/);
              if (!match) continue;
              if (!/\b(?:text-|font-|uppercase|tracking-|italic)/.test(value)) continue;
              if (/\bopacity-40\b/.test(value) && /\bgroup-hover:opacity-100\b/.test(value) && !/\bopacity-0\b/.test(value)) {
                continue;
              }
              if (/\bopacity-40\b/.test(value) && /\btext-red-/.test(value)) {
                continue;
              }
              context.report({ node: lit, messageId: 'lowContrast', data: { token: match[0] } });
            }
          },
        };
      },
    },
  },
};

export default [
  {
    files: ['src/**/*.{js,jsx}'],
    ignores: ['src/**/*.test.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      a11y: a11yPlugin,
    },
    rules: {
      'a11y/no-micro-type': 'error',
      'a11y/no-outline-none-without-focus-visible': 'error',
      'a11y/no-hover-only-destructive': 'error',
      'a11y/no-low-contrast-label-opacity': 'error',
    },
  },
];
