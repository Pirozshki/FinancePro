/** Cent-exact money helpers. Keep dollar floats out of UI math. */

const toCents = (dollars) => Math.round(Number(dollars) * 100);

const fromCents = (cents) => cents / 100;

export const parseMoney = (value) => {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 0;
    return fromCents(toCents(value));
  }
  if (value == null) return 0;
  const cleaned = String(value).replace(/[^0-9.+-]/g, '');
  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed)) return 0;
  return fromCents(toCents(parsed));
};

export const addMoney = (...amounts) =>
  fromCents(amounts.reduce((sum, amount) => sum + toCents(parseMoney(amount)), 0));

export const sumMoney = (items, pick = (item) => item.amount) =>
  fromCents(
    items.reduce((sum, item) => sum + toCents(parseMoney(pick(item))), 0)
  );

export const formatCurrency = (value, { signed = false, fractionDigits = 2 } = {}) => {
  const amount = parseMoney(value);
  const abs = Math.abs(amount).toLocaleString(undefined, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  if (signed) {
    if (amount < 0) return `-$${abs}`;
    if (amount > 0) return `+$${abs}`;
    return `$${abs}`;
  }
  if (amount < 0) return `-$${abs}`;
  return `$${abs}`;
};

export const summarizeMonth = ({ income = 0, expenses = [], limits = {} } = {}) => {
  const expenseItems = expenses.filter((item) => item.type !== 'income');
  const incomeItems = expenses.filter((item) => item.type === 'income');
  const totalExp = sumMoney(expenseItems);
  const extraIncome = sumMoney(incomeItems);
  const effectiveIncome = addMoney(income, extraIncome);
  const balance = addMoney(effectiveIncome, -totalExp);
  const totalLimit = sumMoney(Object.values(limits || {}), (v) => v);
  const projectedSavings = addMoney(effectiveIncome, -totalLimit);

  const categoryTotals = expenseItems.reduce((acc, item) => {
    const key = item.category || 'Uncategorized';
    acc[key] = addMoney(acc[key] || 0, item.amount);
    return acc;
  }, {});

  return {
    expenseItems,
    incomeItems,
    totalExp,
    extraIncome,
    effectiveIncome,
    balance,
    totalLimit,
    hasTargets: totalLimit > 0,
    projectedSavings,
    categoryTotals,
  };
};
