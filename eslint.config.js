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

const budgetMoneyPlugin = {
  rules: {
    'no-inline-currency-format': {
      meta: {
        type: 'problem',
        messages: {
          useFormatCurrency:
            'Use formatCurrency() from "../utils/money" instead of inline toLocaleString() currency formatting (avoids "$-150.50" sign bugs and inconsistent rounding).',
        },
      },
      create(context) {
        return {
          CallExpression(node) {
            if (
              node.callee.type === 'MemberExpression' &&
              !node.callee.computed &&
              node.callee.property.name === 'toLocaleString'
            ) {
              context.report({ node, messageId: 'useFormatCurrency' });
            }
          },
        };
      },
    },
    'no-raw-money-math': {
      meta: {
        type: 'problem',
        messages: {
          useParseMoney:
            'Use parseMoney() from "../utils/money" instead of parseFloat() for monetary amounts (handles comma separators like "-1,250.00" and rounds to cents).',
          useSumMoney:
            'Use sumMoney(), addMoney(), or summarizeMonth() from "../utils/money" instead of raw floating-point arithmetic on amounts.',
        },
      },
      create(context) {
        function isAmountAccess(node) {
          return (
            node &&
            node.type === 'MemberExpression' &&
            !node.computed &&
            node.property.name === 'amount'
          );
        }

        function containsAmountAccess(node) {
          if (!node || typeof node !== 'object') return false;
          if (isAmountAccess(node)) return true;
          for (const key of Object.keys(node)) {
            if (key === 'parent') continue;
            const value = node[key];
            if (Array.isArray(value)) {
              if (value.some(containsAmountAccess)) return true;
            } else if (value && typeof value.type === 'string') {
              if (containsAmountAccess(value)) return true;
            }
          }
          return false;
        }

        return {
          CallExpression(node) {
            if (node.callee.type === 'Identifier' && node.callee.name === 'parseFloat') {
              context.report({ node, messageId: 'useParseMoney' });
            }
            if (
              node.callee.type === 'MemberExpression' &&
              !node.callee.computed &&
              node.callee.property.name === 'reduce' &&
              node.arguments.length > 0 &&
              containsAmountAccess(node.arguments[0])
            ) {
              context.report({ node, messageId: 'useSumMoney' });
            }
          },
        };
      },
    },
  },
};

export default [
  {
    files: ['src/components/**/*.{js,jsx}', 'src/App.jsx'],
    ignores: ['src/**/*.test.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      budget: budgetMoneyPlugin,
    },
    rules: {
      'budget/no-inline-currency-format': 'error',
      'budget/no-raw-money-math': 'error',
    },
  },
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
