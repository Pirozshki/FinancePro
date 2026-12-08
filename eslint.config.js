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
];
