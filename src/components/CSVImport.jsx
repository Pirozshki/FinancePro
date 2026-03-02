import React, { useState, useRef, useEffect, useCallback } from 'react';

// Maps Chase credit card categories to FinancePro categories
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

// Keyword matching for checking account exports
const DESCRIPTION_KEYWORD_MAP = [
  { keywords: ['FRYS', 'KROGER', 'JEWEL', 'TRADER JOE', 'ALDI', 'PETES FRESH', 'WHOLE FOODS', 'MARIANO', 'INSTACART', 'DOLLAR TREE', 'SCHNUCKS'], category: '🛒 Groceries' },
  { keywords: ['STARBUCKS', 'COFFEE', 'PANERA', 'PORTILLO', 'JERSEY MIKE', 'NANCYS PIZZA', 'NANCYS PIZZERIA', 'GRAZIANO', 'TST*', 'HOOLIGANS', 'MAROUF', 'HARAZ', 'PEIXOTO', 'GOST', 'BILLY GOAT', 'CIELO CONCESSIONS', 'RESTAURANT', 'PIZZERIA', 'TAVERN'], category: '🍔 Dining Out' },
  { keywords: ['SHELL', 'CHEVRON', 'CIRCLE K', 'CASEY', 'GAS N WASH', 'SCHOOLHOUSE GAS'], category: '🚗 Transport' },
  { keywords: ['COMCAST', 'XFINITY', 'NICOR GAS', 'COMED', 'VERIZON', 'PLANET FITNESS', 'AT&T'], category: '⚡ Utilities' },
  { keywords: ['WEALTHFRONT', 'QAPITAL', 'FID BKG', 'ILD529', 'FIDELITY'], category: '💰 Savings' },
  { keywords: ['SLOAN PARK', 'CHICAGO CUBS', 'CIELO', '2SLOAN', 'LEVY@ SLOAN'], category: '⚾ Cubs Trip' },
  { keywords: ['GYMNASTICS', 'HOBBYLOBBY', 'TIKTOK SHOP', 'BARNES & NOBLE', 'TJMAXX', 'TARGET'], category: '🎢 Kids/Family' },
  { keywords: ['NSM ', 'MR.COOPER', 'MORTGAGE', 'BRGHTWHL'], category: '🏠 Rent/Mortgage' },
  { keywords: ['LOWE\'S', 'LOWES', 'HOME DEPOT'], category: '🏠 Rent/Mortgage' },
];

const matchByDescription = (description) => {
  if (!description) return null;
  const upper = description.toUpperCase();
  for (const { keywords, category } of DESCRIPTION_KEYWORD_MAP) {
    if (keywords.some(k => upper.includes(k.toUpperCase()))) return category;
  }
  return null;
};

const parseCSVLine = (line) => {
  const cols = [];
  let current = '';
  let inQuotes = false;
  for (const char of line) {
    if (char === '"') { inQuotes = !inQuotes; }
    else if (char === ',' && !inQuotes) { cols.push(current.trim()); current = ''; }
    else { current += char; }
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

const parseChaseCSV = (text) => {
  const lines = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim().split('\n').filter(l => l.trim());

  const headerIdx = lines.findIndex(l => {
    const normalized = l.replace(/"/g, '').trim();
    return normalized.startsWith('Transaction Date') ||
           normalized.startsWith('Date,') ||
           normalized.startsWith('Details,');
  });
  if (headerIdx === -1) return null;

  const headers = parseCSVLine(lines[headerIdx]).map(h => h.replace(/"/g, ''));
  const col = (name) => headers.findIndex(h => h === name);

  const dateIdx = col('Transaction Date') !== -1 ? col('Transaction Date') :
                  col('Posting Date') !== -1    ? col('Posting Date') :
                                                  col('Date');
  const descIdx = col('Description');
  const amtIdx  = col('Amount');
  const catIdx  = col('Category');
  const typeIdx = col('Type');

  if (dateIdx === -1 || descIdx === -1 || amtIdx === -1) return null;

  const transactions = [];

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const cols = parseCSVLine(lines[i]);
    const amount = parseFloat(cols[amtIdx]);
    const type = typeIdx >= 0 ? cols[typeIdx]?.replace(/"/g, '').trim() : '';

    if (isNaN(amount) || amount >= 0) continue;
    if (['Payment', 'Return', 'Credit'].includes(type)) continue;

    const chaseCategory  = catIdx >= 0 ? cols[catIdx]?.replace(/"/g, '').trim() : '';
    const description    = cols[descIdx]?.replace(/"/g, '').trim();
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

const CSVImport = ({ categories, onImport, onClose }) => {
  const [step, setStep] = useState('upload');
  const [transactions, setTransactions] = useState([]);
  const [error, setError] = useState('');
  const fileRef = useRef();
  const modalRef = useRef();
  const closeButtonRef = useRef();

  // Focus trap + Escape to close
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Tab' && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    // Focus close button on mount
    setTimeout(() => closeButtonRef.current?.focus(), 50);

    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setError('');

    const reader = new FileReader();
    reader.onload = (evt) => {
      const parsed = parseChaseCSV(evt.target.result);

      if (!parsed) {
        setError('Could not read this file. Make sure you exported it as a CSV from Chase.');
        return;
      }
      if (parsed.length === 0) {
        setError('No expense transactions found in this file. Chase credits and payments are excluded automatically.');
        return;
      }

      const withCategories = parsed.map(t => ({
        ...t,
        category: t.suggestedCategory || '',
        isAutoMatched: !!t.suggestedCategory,
        needsReview: !t.suggestedCategory,
      }));

      setTransactions(withCategories);
      setStep('review');
    };
    reader.readAsText(file);
  };

  const updateCategory = (index, category) => {
    setTransactions(prev => prev.map((t, i) =>
      i === index ? { ...t, category, needsReview: false } : t
    ));
  };

  const handleImport = () => {
    const toImport = transactions.map(t => ({
      ...t,
      category: t.category || categories[0],
    }));
    onImport(toImport);
    setStep('done');
  };

  const needsReviewCount = transactions.filter(t => !t.category).length;

  const formatDate = (dateStr) =>
    new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-dialog-title"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div ref={modalRef} className="neu-flat p-8 w-full max-w-3xl max-h-[88vh] flex flex-col gap-6">

        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h2 id="csv-dialog-title" className="text-xl font-black text-indigo-500 uppercase tracking-tight">
              Chase CSV Import
            </h2>
            <p className="text-xs text-[--text-muted] mt-1">
              {step === 'upload' && 'Upload your Chase transaction export'}
              {step === 'review' && `${transactions.length} expenses found — review categories before importing`}
              {step === 'done'   && `${transactions.length} transactions imported across your monthly ledgers`}
            </p>
          </div>
          <button
            ref={closeButtonRef}
            onClick={onClose}
            aria-label="Close import dialog"
            className="neu-button p-3 rounded-2xl text-sm font-bold text-[--text-muted] hover:text-[--text-primary]"
          >
            ✕
          </button>
        </div>

        {/* ── UPLOAD STEP ── */}
        {step === 'upload' && (
          <div className="flex flex-col items-center justify-center gap-6 py-10">
            <div className="text-5xl" aria-hidden="true">🏦</div>
            <div className="text-center space-y-2">
              <p className="text-sm font-semibold text-[--text-secondary]">
                How to get your Chase CSV:
              </p>
              <ol className="text-xs text-[--text-muted] space-y-1 text-left list-decimal list-inside">
                <li>Go to chase.com and sign in</li>
                <li>Open your checking or credit card account</li>
                <li>Click <strong>Download</strong> (top right of transactions)</li>
                <li>Select <strong>CSV</strong> format and your date range</li>
                <li>Upload the downloaded file below</li>
              </ol>
            </div>
            {error && (
              <p className="text-xs text-red-500 font-semibold text-center max-w-sm" role="alert">{error}</p>
            )}
            <input ref={fileRef} type="file" accept=".csv,.CSV,text/csv" className="hidden" onChange={handleFile} aria-label="Choose CSV file" />
            <button
              onClick={() => fileRef.current.click()}
              className="neu-button px-8 py-4 rounded-2xl font-bold text-indigo-600 uppercase tracking-wide text-sm"
            >
              Choose CSV File
            </button>
          </div>
        )}

        {/* ── REVIEW STEP ── */}
        {step === 'review' && (
          <>
            {needsReviewCount > 0 && (
              <div className="neu-inset px-4 py-3 flex items-center gap-2" role="alert">
                <span className="text-amber-500" aria-hidden="true">⚠️</span>
                <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                  {needsReviewCount} transaction{needsReviewCount !== 1 ? 's' : ''} couldn't be auto-categorized — select a category before importing.
                </p>
              </div>
            )}

            <div className="overflow-y-auto flex-1">
              <table className="w-full text-left border-separate border-spacing-y-2">
                <thead>
                  <tr className="text-xs uppercase tracking-wide text-[--text-faint]">
                    <th scope="col" className="px-3">Date</th>
                    <th scope="col" className="px-3">Description</th>
                    <th scope="col" className="px-3 text-right">Amount</th>
                    <th scope="col" className="px-3">Category</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((t, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2 text-xs font-medium text-[--text-muted] whitespace-nowrap">
                        {formatDate(t.date)}
                      </td>
                      <td className="px-3 py-2 text-sm font-semibold text-[--text-primary] max-w-[180px] truncate" title={t.description}>
                        {t.description}
                      </td>
                      <td className="px-3 py-2 text-right font-black text-indigo-500 text-sm whitespace-nowrap tabular-nums">
                        ${t.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={t.category}
                          onChange={e => updateCategory(i, e.target.value)}
                          aria-label={`Category for ${t.description}`}
                          className={`neu-inset px-2 py-1.5 bg-transparent text-xs font-semibold appearance-none cursor-pointer w-full ${
                            !t.category
                              ? 'text-amber-500 border border-amber-500/30 rounded'
                              : t.isAutoMatched
                              ? 'text-indigo-500'
                              : 'text-[--text-muted]'
                          }`}
                        >
                          {!t.category && (
                            <option value="" disabled>— Select category —</option>
                          )}
                          {categories.map(c => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="text-xs text-[--text-faint] italic">
              Indigo categories were auto-matched. <span className="text-amber-500">Amber</span> rows need a category selected.
            </p>

            <button
              onClick={handleImport}
              className="neu-button w-full py-4 rounded-2xl font-bold text-indigo-600 uppercase tracking-wide text-sm"
            >
              Import {transactions.length} Transactions
            </button>
          </>
        )}

        {/* ── DONE STEP ── */}
        {step === 'done' && (
          <div className="flex flex-col items-center justify-center gap-4 py-12">
            <div className="text-5xl" aria-hidden="true">✅</div>
            <p className="font-black text-indigo-500 uppercase tracking-wide text-sm">Import Complete</p>
            <p className="text-xs text-[--text-muted] text-center">
              {transactions.length} transactions added. Each one was placed in its correct month automatically.
            </p>
            <button
              onClick={onClose}
              className="neu-button px-8 py-4 rounded-2xl font-bold text-indigo-600 uppercase tracking-wide text-sm mt-4"
            >
              Done
            </button>
          </div>
        )}

      </div>
    </div>
  );
};

export default CSVImport;
