import React, { useState } from 'react';

// Strips noise from raw bank descriptions
const cleanDescription = (desc) => {
  if (!desc) return desc;
  let s = desc;
  s = s.replace(/^POS DEBIT\s+/i, '');
  s = s.replace(/ORIG CO NAME:\s*/i, '').replace(/\s*CO ENTRY DESCR:.*$/i, '');
  s = s.replace(/\s+WEB ID:[\s\S]*$/i, '').replace(/\s+PPD ID:[\s\S]*$/i, '');
  s = s.replace(/\s+\d{2}\/\d{2,3}$/, '');
  s = s.replace(/\b\d{9,}\b/g, '');
  s = s.replace(/\s{2,}/g, ' ').trim();
  s = s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
  return s.trim() || desc.trim();
};

const formatDate = (dateStr) => {
  if (!dateStr) return '';
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const formatCurrency = (val) =>
  '$' + val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const SummaryTable = ({ expenses, categoryLimits = {}, categories = [], onDelete, onUpdateCategory }) => {
  const [search, setSearch] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState(null);

  const expenseItems = expenses.filter(e => e.type !== 'income');
  const incomeItems  = expenses.filter(e => e.type === 'income');

  // ── Category breakdown (expenses only)
  const categoryTotals = expenseItems.reduce((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.amount;
    return acc;
  }, {});

  const totalSpent = expenseItems.reduce((sum, e) => sum + e.amount, 0);
  const sortedCategories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);

  // ── All transactions sorted by date
  const sortedExpenses = [...expenses].sort((a, b) =>
    new Date(b.date || 0) - new Date(a.date || 0)
  );

  // ── Search filter
  const filteredExpenses = search.trim()
    ? sortedExpenses.filter(e =>
        cleanDescription(e.description)?.toLowerCase().includes(search.toLowerCase()) ||
        e.description?.toLowerCase().includes(search.toLowerCase()) ||
        e.category?.toLowerCase().includes(search.toLowerCase())
      )
    : sortedExpenses;

  // ── Group filtered transactions by date
  const groupedByDate = filteredExpenses.reduce((acc, e) => {
    const key = e.date || 'Unknown';
    if (!acc[key]) acc[key] = [];
    acc[key].push(e);
    return acc;
  }, {});

  return (
    <div className="space-y-6">

      {/* ── SPENDING BREAKDOWN ── */}
      <section className="neu-flat p-8 space-y-6" aria-labelledby="breakdown-heading">
        <div className="flex items-center justify-between">
          <h2 id="breakdown-heading" className="text-lg font-black text-[--text-secondary] uppercase tracking-tight">
            Spending Breakdown
          </h2>
          <div className="neu-inset px-4 py-2 text-right">
            <p className="text-xs text-[--text-muted] uppercase tracking-wide font-semibold">Total Spent</p>
            <p className="text-xl font-black text-indigo-500 tabular-nums">
              {formatCurrency(totalSpent)}
            </p>
          </div>
        </div>

        {/* Extra income summary */}
        {incomeItems.length > 0 && (
          <div className="neu-inset px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-[--text-muted]">Extra Income This Month</span>
            <span className="text-sm font-black text-green-500 tabular-nums">
              +{formatCurrency(incomeItems.reduce((s, e) => s + e.amount, 0))}
            </span>
          </div>
        )}

        {sortedCategories.length === 0 ? (
          <p className="py-10 text-center text-[--text-faint] italic text-sm">No expenses logged yet.</p>
        ) : (
          <div className="space-y-5">
            {sortedCategories.map(([cat, total]) => {
              const limit = categoryLimits[cat] || 0;
              const hasLimit = limit > 0;
              const pct = hasLimit ? Math.min((total / limit) * 100, 100) : 0;
              const isOver = hasLimit && total > limit;
              const txCount = expenseItems.filter(e => e.category === cat).length;
              const pctOfTotal = totalSpent > 0 ? ((total / totalSpent) * 100).toFixed(0) : 0;

              return (
                <div key={cat} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm font-bold text-[--text-primary] truncate">{cat}</span>
                      <span className="text-xs text-[--text-faint] font-medium shrink-0">
                        {txCount} {txCount === 1 ? 'item' : 'items'} · {pctOfTotal}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isOver && (
                        <span className="text-xs bg-red-500/10 text-red-500 px-2 py-0.5 rounded-full font-bold">
                          Over Budget
                        </span>
                      )}
                      <span className={`text-sm font-black tabular-nums ${isOver ? 'text-red-500' : 'text-indigo-500'}`}>
                        {formatCurrency(total)}
                      </span>
                      {hasLimit && (
                        <span className="text-xs text-[--text-faint] font-medium">
                          / ${limit.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                  {hasLimit && (
                    <div
                      className="neu-inset h-1.5 w-full p-px"
                      role="progressbar"
                      aria-valuenow={Math.round(pct)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${cat}: ${Math.round(pct)}% of budget used`}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${isOver ? 'bg-red-500' : 'bg-indigo-500'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ── TRANSACTION LEDGER ── */}
      <section className="neu-flat p-8 space-y-6" aria-labelledby="ledger-heading">
        <div className="flex items-center justify-between gap-4">
          <h2 id="ledger-heading" className="text-lg font-black text-[--text-secondary] uppercase tracking-tight shrink-0">
            Transaction Ledger
          </h2>
          {/* Search bar */}
          <div className="neu-inset flex items-center px-3 py-2 gap-2 flex-1 max-w-xs">
            <span className="text-[--text-faint] text-sm" aria-hidden="true">🔍</span>
            <input
              type="text"
              placeholder="Search transactions…"
              aria-label="Search transactions"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-transparent text-sm w-full placeholder:text-[--text-faint] dark:text-white"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="text-[--text-muted] hover:text-[--text-primary] text-sm font-bold transition-opacity"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {search && filteredExpenses.length === 0 && (
          <p className="py-6 text-center text-[--text-faint] italic text-sm">No transactions match "{search}"</p>
        )}

        {Object.keys(groupedByDate).length === 0 && !search ? (
          <div className="py-12 text-center">
            <p className="text-[--text-faint] italic text-sm">No transactions yet.</p>
            <p className="text-xs text-[--text-faint] mt-2">Use the Quick Entry form to add your first one.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(groupedByDate).map(([date, txns]) => (
              <div key={date}>
                <p className="text-xs font-bold text-[--text-faint] uppercase tracking-wide mb-2 px-1">
                  {date !== 'Unknown' ? formatDate(date) : 'Unknown Date'}
                </p>
                <div className="space-y-1">
                  {txns.map(exp => {
                    const isIncome = exp.type === 'income';
                    const isEditingCat = editingCategoryId === exp.id;

                    return (
                      <div key={exp.id} className={`group flex items-center gap-3 neu-inset px-4 py-3 ${isIncome ? 'border-l-2 border-green-500/40' : ''}`}>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[--text-primary] truncate">
                            {isIncome && <span className="text-green-500 mr-1" aria-hidden="true">↑</span>}
                            {cleanDescription(exp.description)}
                          </p>

                          {/* Category — click to edit */}
                          {isEditingCat ? (
                            <select
                              autoFocus
                              aria-label={`Change category for ${cleanDescription(exp.description)}`}
                              value={exp.category || ''}
                              onChange={(e) => {
                                onUpdateCategory && onUpdateCategory(exp.id, e.target.value);
                                setEditingCategoryId(null);
                              }}
                              onBlur={() => setEditingCategoryId(null)}
                              className="mt-0.5 text-xs font-semibold bg-transparent text-indigo-500 cursor-pointer appearance-none"
                            >
                              {categories.map(c => (
                                <option key={c} value={c} className="dark:bg-gray-800">{c}</option>
                              ))}
                            </select>
                          ) : (
                            <button
                              onClick={() => !isIncome && setEditingCategoryId(exp.id)}
                              title={isIncome ? undefined : 'Click to change category'}
                              aria-label={isIncome ? undefined : `Change category: ${exp.category || 'Uncategorized'}`}
                              className={`text-xs font-medium mt-0.5 text-left transition-opacity ${
                                isIncome
                                  ? 'text-green-500/60 cursor-default'
                                  : 'text-[--text-faint] hover:text-indigo-400 cursor-pointer'
                              }`}
                            >
                              {isIncome ? 'Income' : (exp.category || 'Uncategorized')}
                              {!isIncome && <span className="ml-1 opacity-60" aria-hidden="true">✏︎</span>}
                            </button>
                          )}
                        </div>

                        <span className={`text-sm font-black whitespace-nowrap tabular-nums ${isIncome ? 'text-green-500' : 'text-indigo-500'}`}>
                          {isIncome ? '+' : ''}{formatCurrency(exp.amount)}
                        </span>
                        <button
                          onClick={() => onDelete && onDelete(exp.id)}
                          aria-label={`Delete ${cleanDescription(exp.description)}`}
                          className="text-red-400 opacity-40 group-hover:opacity-100 p-1 hover:scale-110 transition-all text-xs shrink-0"
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

    </div>
  );
};

export default SummaryTable;
