import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  finalizeImportCategories,
  matchByDescription,
  parseChaseCSV,
  parseChaseCSVCreditOnly,
  prepareReviewTransactions,
} from './chaseCsv.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const CREDIT_CSV = `\uFEFFTransaction Date,Post Date,Description,Category,Type,Amount,Memo
02/01/2026,02/02/2026,STARBUCKS STORE 123,Food & Drink,Sale,-5.45,
02/03/2026,02/04/2026,PAYMENT THANK YOU,Payment,Payment,200.00,
`;

const CHECKING_CSV = `Details,Posting Date,Description,Amount,Type,Balance,Check or Slip #
DEBIT,02/10/2026,FRYS FOOD STORE 42,-42.17,ACH_DEBIT,1000.00,
DEBIT,02/11/2026,SHELL OIL 998,-30.00,ACH_DEBIT,970.00,
CREDIT,02/12/2026,PAYROLL ACME,2500.00,ACH_CREDIT,3470.00,
`;

describe('parseChaseCSV — credit card export', () => {
  it('parses expenses and skips payments', () => {
    const rows = parseChaseCSV(CREDIT_CSV);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].description, 'STARBUCKS STORE 123');
    assert.equal(rows[0].amount, 5.45);
    assert.equal(rows[0].suggestedCategory, '🍔 Dining Out');
    assert.equal(rows[0].date, '2026-02-01');
  });
});

describe('parseChaseCSV — checking export (770ad1d weed)', () => {
  it('credit-only historical parser rejects checking CSV', () => {
    assert.equal(parseChaseCSVCreditOnly(CHECKING_CSV), null);
  });

  it('current parser accepts Details/Posting Date headers', () => {
    const rows = parseChaseCSV(CHECKING_CSV);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].date, '2026-02-10');
    assert.equal(rows[0].suggestedCategory, '🛒 Groceries');
    assert.equal(rows[1].suggestedCategory, '🚗 Transport');
  });
});

describe('prepareReviewTransactions — silent categories[0] weed (d1060c4)', () => {
  it('leaves unmatched category empty instead of defaulting to Rent/Mortgage', () => {
    const categories = ['🏠 Rent/Mortgage', '🛒 Groceries', '🍔 Dining Out'];
    const weedDefault = (parsed) =>
      parsed.map((t) => ({
        ...t,
        category: t.suggestedCategory || categories[0],
      }));

    const parsed = [
      { description: 'UNKNOWN MERCHANT XYZ', suggestedCategory: null, amount: 12 },
      { description: 'FRYS', suggestedCategory: '🛒 Groceries', amount: 20 },
    ];

    const broken = weedDefault(parsed);
    assert.equal(broken[0].category, '🏠 Rent/Mortgage');

    const fixed = prepareReviewTransactions(parsed);
    assert.equal(fixed[0].category, '');
    assert.equal(fixed[0].needsReview, true);
    assert.equal(fixed[1].category, '🛒 Groceries');
    assert.equal(fixed[1].isAutoMatched, true);
  });

  it('only applies categories[0] at finalize time', () => {
    const categories = ['🏠 Rent/Mortgage', '🛒 Groceries'];
    const finalized = finalizeImportCategories(
      [{ category: '' }, { category: '🛒 Groceries' }],
      categories
    );
    assert.equal(finalized[0].category, '🏠 Rent/Mortgage');
    assert.equal(finalized[1].category, '🛒 Groceries');
  });
});

describe('matchByDescription', () => {
  it('maps checking merchants without a Category column', () => {
    assert.equal(matchByDescription('QAPITAL TRANSFER'), '💰 Savings');
    assert.equal(matchByDescription('RANDOM THING'), null);
  });
});

describe('CSVImport wiring guard', () => {
  it('routes review through prepareReviewTransactions (no categories[0] default)', () => {
    const src = fs.readFileSync(path.join(root, 'src/components/CSVImport.jsx'), 'utf8');
    assert.match(src, /prepareReviewTransactions/);
    assert.doesNotMatch(src, /suggestedCategory\s*\|\|\s*categories\[0\]/);
    assert.doesNotMatch(src, /category:\s*t\.suggestedCategory\s*\|\|\s*categories\[0\]/);
  });
});
