import { parseMoney } from './money.js';

const CHASE_CATEGORY_MAP = {
  'Food & Drink': '🍔 Dining Out',
  'Groceries': '🛒 Groceries',
  'Travel': '✈️ Travel',
  'Gas': '🚗 Transport',
  'Automotive': '🚗 Transport',
  'Bills & Utilities': '⚡ Utilities',
  'Home': '🏠 Rent/Mortgage',
  'Mortgage & Rent': '🏠 Rent/Mortgage',
  'Entertainment': '🎢 Kids/Family',
  'Health & Wellness': '🛒 Groceries',
  'Fees & Adjustments': '⚡ Utilities',
};

const DESCRIPTION_KEYWORD_MAP = [
  { keywords: ['FRYS', 'KROGER', 'JEWEL', 'TRADER JOE', 'ALDI', 'PETES FRESH', 'WHOLE FOODS', 'MARIANO', 'INSTACART', 'DOLLAR TREE', 'SCHNUCKS'], category: '🛒 Groceries' },
  { keywords: ['STARBUCKS', 'COFFEE', 'PANERA', 'PORTILLO', 'JERSEY MIKE', 'NANCYS PIZZA', 'NANCYS PIZZERIA', 'GRAZIANO', 'TST*', 'HOOLIGANS', 'MAROUF', 'HARAZ', 'PEIXOTO', 'GOST', 'BILLY GOAT', 'CIELO CONCESSIONS', 'RESTAURANT', 'PIZZERIA', 'TAVERN'], category: '🍔 Dining Out' },
  { keywords: ['SHELL', 'CHEVRON', 'CIRCLE K', 'CASEY', 'GAS N WASH', 'SCHOOLHOUSE GAS'], category: '🚗 Transport' },
  { keywords: ['COMCAST', 'XFINITY', 'NICOR GAS', 'COMED', 'VERIZON', 'PLANET FITNESS', 'AT&T'], category: '⚡ Utilities' },
  { keywords: ['WEALTHFRONT', 'QAPITAL', 'FID BKG', 'ILD529', 'FIDELITY'], category: '💰 Savings' },
  { keywords: ['SLOAN PARK', 'CHICAGO CUBS', 'CIELO', '2SLOAN', 'LEVY@ SLOAN'], category: '⚾ Cubs Trip' },
  { keywords: ['GYMNASTICS', 'HOBBYLOBBY', 'TIKTOK SHOP', 'BARNES & NOBLE', 'TJMAXX', 'TARGET'], category: '🎢 Kids/Family' },
  { keywords: ['NSM ', 'MR.COOPER', 'MORTGAGE', 'BRGHTWHL'], category: '🏠 Rent/Mortgage' },
  { keywords: ["LOWE'S", 'LOWES', 'HOME DEPOT'], category: '🏠 Rent/Mortgage' },
];

export const matchByDescription = (description) => {
  if (!description) return null;
  const upper = description.toUpperCase();
  for (const { keywords, category } of DESCRIPTION_KEYWORD_MAP) {
    if (keywords.some((k) => upper.includes(k.toUpperCase()))) return category;
  }
  return null;
};

const parseCSVLine = (line) => {
  const cols = [];
  let current = '';
  let inQuotes = false;
  for (const char of line) {
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      cols.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  cols.push(current.trim());
  return cols;
};

const toISODate = (dateStr) => {
  const parts = dateStr.replace(/"/g, '').split('/');
  if (parts.length === 3) {
    return `${parts[2]}-${parts[0].padStart(2, '0')}-${parts[1].padStart(2, '0')}`;
  }
  return dateStr;
};

const isChaseHeader = (line) => {
  const normalized = line.replace(/"/g, '').trim();
  return (
    normalized.startsWith('Transaction Date') ||
    normalized.startsWith('Date,') ||
    normalized.startsWith('Details,')
  );
};

const resolveDateColumn = (headers) => {
  const col = (name) => headers.findIndex((h) => h === name);
  if (col('Transaction Date') !== -1) return col('Transaction Date');
  if (col('Posting Date') !== -1) return col('Posting Date');
  return col('Date');
};

/** Historical credit-card-only parser from before 770ad1d — used in regression tests. */
export const parseChaseCSVCreditOnly = (text) => {
  const lines = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim().split('\n').filter((l) => l.trim());
  const headerIdx = lines.findIndex((l) => {
    const normalized = l.replace(/"/g, '').trim();
    return normalized.startsWith('Transaction Date') || normalized.startsWith('Date,');
  });
  if (headerIdx === -1) return null;
  const headers = parseCSVLine(lines[headerIdx]).map((h) => h.replace(/"/g, ''));
  const col = (name) => headers.findIndex((h) => h === name);
  const dateIdx = col('Transaction Date') !== -1 ? col('Transaction Date') : col('Date');
  const descIdx = col('Description');
  const amtIdx = col('Amount');
  if (dateIdx === -1 || descIdx === -1 || amtIdx === -1) return null;
  return [];
};

export const parseChaseCSV = (text) => {
  const lines = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim().split('\n').filter((l) => l.trim());
  const headerIdx = lines.findIndex(isChaseHeader);
  if (headerIdx === -1) return null;

  const headers = parseCSVLine(lines[headerIdx]).map((h) => h.replace(/"/g, ''));
  const col = (name) => headers.findIndex((h) => h === name);
  const dateIdx = resolveDateColumn(headers);
  const descIdx = col('Description');
  const amtIdx = col('Amount');
  const catIdx = col('Category');
  const typeIdx = col('Type');

  if (dateIdx === -1 || descIdx === -1 || amtIdx === -1) return null;

  const transactions = [];

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const cols = parseCSVLine(lines[i]);
    const rawAmount = cols[amtIdx];
    const amount = parseMoney(rawAmount);
    const type = typeIdx >= 0 ? cols[typeIdx]?.replace(/"/g, '').trim() : '';

    if (!rawAmount || Number.isNaN(Number(String(rawAmount).replace(/[^0-9.+-]/g, ''))) || amount >= 0) continue;
    if (['Payment', 'Return', 'Credit'].includes(type)) continue;

    const chaseCategory = catIdx >= 0 ? cols[catIdx]?.replace(/"/g, '').trim() : '';
    const description = cols[descIdx]?.replace(/"/g, '').trim();
    const suggestedCategory =
      CHASE_CATEGORY_MAP[chaseCategory] || matchByDescription(description) || null;

    transactions.push({
      date: toISODate(cols[dateIdx]),
      description,
      amount: Math.abs(amount),
      chaseCategory,
      suggestedCategory,
    });
  }

  return transactions;
};

/**
 * Build review rows. Unmatched categories stay empty so the UI forces a choice.
 * Never default to categories[0] (historical "everything is Rent/Mortgage" bug).
 */
export const prepareReviewTransactions = (parsed) =>
  parsed.map((t) => ({
    ...t,
    category: t.suggestedCategory || '',
    isAutoMatched: !!t.suggestedCategory,
    needsReview: !t.suggestedCategory,
  }));

/** Last-resort fallback only at import commit time, never during review. */
export const finalizeImportCategories = (transactions, categories) => {
  if (!categories?.length) {
    throw new Error('finalizeImportCategories requires a non-empty categories list');
  }
  return transactions.map((t) => ({
    ...t,
    category: t.category || categories[0],
  }));
};
