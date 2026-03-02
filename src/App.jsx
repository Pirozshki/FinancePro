import React, { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from './supabaseClient';
import Dashboard from './components/Dashboard';
import TransactionForm from './components/TransactionForm';
import SummaryTable from './components/SummaryTable';
import LimitManager from './components/LimitManager';
import CSVImport from './components/CSVImport';

const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const App = () => {
  const [currentMonth, setCurrentMonth] = useState(months[new Date().getMonth()]);
  const [isDark, setIsDark] = useState(false);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [showCSVImport, setShowCSVImport] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle');
  const [undoItem, setUndoItem] = useState(null);
  const undoTimerRef = useRef(null);
  const csvButtonRef = useRef(null);

  // Initial Fetch & Real-time Subscription
  useEffect(() => {
    const fetchData = async () => {
      try {
        const { data: cloudData, error } = await supabase
          .from('budget_data')
          .select('content')
          .eq('id', 1)
          .maybeSingle();

        if (error) throw error;

        if (cloudData) {
          setData(cloudData.content);
        } else {
          setData({
            income: 20000,
            categories: ['🏠 Rent/Mortgage', '🛒 Groceries', '⚡ Utilities', '🎢 Kids/Family', '⚾ Cubs Trip', '🚗 Transport', '✈️ Travel', '🍔 Dining Out', '💰 Savings'],
            monthlyData: {}
          });
        }
      } catch (err) {
        console.error("Fetch error:", err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchData();

    const channel = supabase.channel('realtime-budget')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'budget_data' },
        (payload) => {
          if (payload.new && payload.new.content) {
            setData(payload.new.content);
          }
        })
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, []);

  // Save changes to cloud
  useEffect(() => {
    if (!loading && data) {
      setSaveStatus('saving');
      const timer = setTimeout(async () => {
        const { error } = await supabase
          .from('budget_data')
          .upsert(
            { id: 1, content: data },
            { onConflict: 'id' }
          );

        if (error) {
          console.error("Save Error:", error.message);
          setSaveStatus('idle');
        } else {
          setSaveStatus('saved');
          setTimeout(() => setSaveStatus('idle'), 2500);
        }
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [data, loading]);

  // System Theme Sync
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e) => {
      setIsDark(e.matches);
      document.documentElement.classList.toggle('dark', e.matches);
    };
    setIsDark(mq.matches);
    document.documentElement.classList.toggle('dark', mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const toggleDarkMode = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
  };

  if (loading || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#e0e5ec] dark:bg-[#1a1d23]" role="status" aria-label="Loading application">
        <div className="text-center space-y-4">
          <div className="text-4xl animate-bounce" aria-hidden="true">⚾</div>
          <p className="font-bold text-indigo-500 uppercase tracking-widest animate-pulse">
            Connecting...
          </p>
        </div>
      </div>
    );
  }

  const activeMonthData = data.monthlyData[currentMonth] || { expenses: [], limits: {} };

  const addTransaction = (item) => {
    const updated = { ...data.monthlyData };
    const monthTarget = updated[currentMonth] || { expenses: [], limits: {} };
    monthTarget.expenses = [item, ...monthTarget.expenses];
    updated[currentMonth] = monthTarget;
    setData(prev => ({ ...prev, monthlyData: updated }));
  };

  const deleteTransaction = (id) => {
    // Save for undo
    const itemToDelete = activeMonthData.expenses.find(e => e.id === id);
    if (itemToDelete) {
      setUndoItem({ item: itemToDelete, month: currentMonth });
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      undoTimerRef.current = setTimeout(() => setUndoItem(null), 4000);
    }

    const updated = { ...data.monthlyData };
    const monthTarget = updated[currentMonth] || { expenses: [], limits: {} };
    monthTarget.expenses = monthTarget.expenses.filter(e => e.id !== id);
    updated[currentMonth] = monthTarget;
    setData(prev => ({ ...prev, monthlyData: updated }));
  };

  const undoDelete = () => {
    if (!undoItem) return;
    const updated = { ...data.monthlyData };
    const monthTarget = updated[undoItem.month] || { expenses: [], limits: {} };
    monthTarget.expenses = [undoItem.item, ...monthTarget.expenses];
    updated[undoItem.month] = monthTarget;
    setData(prev => ({ ...prev, monthlyData: updated }));
    setUndoItem(null);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
  };

  const updateTransactionCategory = (id, newCategory) => {
    const updated = { ...data.monthlyData };
    const monthTarget = updated[currentMonth] || { expenses: [], limits: {} };
    monthTarget.expenses = monthTarget.expenses.map(e =>
      e.id === id ? { ...e, category: newCategory } : e
    );
    updated[currentMonth] = monthTarget;
    setData(prev => ({ ...prev, monthlyData: updated }));
  };

  const addBulkTransactions = (transactions) => {
    setData(prev => {
      const updated = { ...prev.monthlyData };
      transactions.forEach((t, i) => {
        const date = new Date(t.date + 'T00:00:00');
        const monthName = months[date.getMonth()];
        const monthEntry = updated[monthName] || { expenses: [], limits: {} };
        monthEntry.expenses = [
          { id: Date.now() + i, description: t.description, amount: t.amount, category: t.category, date: t.date, type: 'expense' },
          ...monthEntry.expenses,
        ];
        updated[monthName] = monthEntry;
      });
      return { ...prev, monthlyData: updated };
    });
  };

  const updateLimit = (category, amount) => {
    const updated = { ...data.monthlyData };
    const monthTarget = updated[currentMonth] || { expenses: [], limits: {} };
    monthTarget.limits = { ...monthTarget.limits, [category]: amount };
    updated[currentMonth] = monthTarget;
    setData(prev => ({ ...prev, monthlyData: updated }));
  };

  const saveStatusLabel = saveStatus === 'saving'
    ? 'Saving…'
    : saveStatus === 'saved'
    ? 'Saved'
    : null;

  return (
    <div className={`min-h-screen p-4 md:p-8 lg:p-12 transition-all duration-700 ${currentMonth === 'March' ? 'cubs-theme' : ''}`}>
      <a href="#main-content" className="skip-nav">Skip to main content</a>

      <div className="max-w-7xl mx-auto space-y-10">
        {/* ── HEADER ── */}
        <header className="flex flex-col md:flex-row justify-between items-center gap-6 px-4">
          <div className="flex flex-col">
            <h1 className="text-3xl md:text-4xl font-black tracking-tight text-indigo-500">
              Finance Pro
            </h1>
            <div className="flex items-center gap-3 mt-1">
              <p className="text-xs text-[--text-muted] font-medium">
                Cloud synced
              </p>
              <span
                aria-live="polite"
                aria-atomic="true"
                className={`text-xs font-semibold transition-opacity ${
                  saveStatusLabel ? 'opacity-100' : 'opacity-0'
                } ${saveStatus === 'saving' ? 'text-amber-500' : 'text-green-500'}`}
              >
                {saveStatusLabel || '\u00A0'}
              </span>
            </div>
          </div>

          {/* Month navigation */}
          <nav aria-label="Month navigation" className="flex items-center gap-1">
            <div className="neu-flat p-1.5 flex items-center gap-1 overflow-x-auto max-w-sm no-scrollbar">
              {months.map(m => (
                <button
                  key={m}
                  onClick={() => setCurrentMonth(m)}
                  aria-current={currentMonth === m ? 'true' : undefined}
                  aria-label={m}
                  className={`px-3 py-2 rounded-xl text-xs font-bold tracking-wide transition-all ${
                    currentMonth === m
                      ? 'text-indigo-500 neu-inset'
                      : 'text-[--text-faint] hover:text-[--text-secondary]'
                  }`}
                >
                  {m.substring(0, 3)}
                </button>
              ))}
            </div>
          </nav>

          <div className="flex items-center gap-3">
            <button
              ref={csvButtonRef}
              onClick={() => setShowCSVImport(true)}
              className="neu-button px-5 py-3 rounded-2xl text-xs font-bold text-indigo-500 hover:text-indigo-400 active:scale-95 transition-all"
            >
              Import CSV
            </button>
            <button
              onClick={toggleDarkMode}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="neu-button p-3 rounded-2xl text-sm transition-all"
            >
              {isDark ? '🌙' : '☀️'}
            </button>
          </div>
        </header>

        {/* CSV Import Modal */}
        {showCSVImport && (
          <CSVImport
            categories={data.categories}
            onImport={(txns) => { addBulkTransactions(txns); }}
            onClose={() => {
              setShowCSVImport(false);
              csvButtonRef.current?.focus();
            }}
          />
        )}

        {/* ── MAIN CONTENT ── */}
        <main id="main-content">
          <Dashboard
            income={data.income}
            expenses={activeMonthData.expenses}
            limits={activeMonthData.limits}
            monthName={currentMonth}
          />

          <div className="flex flex-col lg:flex-row gap-10 items-start mt-10">
            <aside className="w-full lg:w-1/3 space-y-10" aria-label="Controls">

              {/* Income input */}
              <section className="neu-flat p-8 space-y-5" aria-labelledby="income-heading">
                <h2 id="income-heading" className="text-xs font-bold text-[--text-muted] uppercase tracking-widest">
                  Monthly Income
                </h2>
                <div className="neu-inset p-4 flex items-center justify-between">
                  <label htmlFor="income-input" className="text-sm font-semibold text-[--text-muted]">Base</label>
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-green-500" aria-hidden="true">$</span>
                    <input
                      id="income-input"
                      type="number"
                      aria-label="Monthly income amount"
                      className="bg-transparent text-right font-bold text-green-500 w-28 text-lg"
                      value={data.income}
                      onChange={(e) => setData(prev => ({ ...prev, income: Number(e.target.value) }))}
                    />
                  </div>
                </div>
              </section>

              <TransactionForm categories={data.categories} onAdd={addTransaction} />
              <LimitManager
                categories={data.categories}
                limits={activeMonthData.limits}
                income={data.income}
                onUpdateLimit={updateLimit}
              />
            </aside>

            <section className="w-full lg:w-2/3" aria-label="Transaction history">
              <SummaryTable
                expenses={activeMonthData.expenses}
                categoryLimits={activeMonthData.limits}
                categories={data.categories}
                onDelete={deleteTransaction}
                onUpdateCategory={updateTransactionCategory}
              />
            </section>
          </div>
        </main>
      </div>

      {/* Undo toast */}
      {undoItem && (
        <div
          className="undo-toast fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 px-5 py-3 rounded-2xl shadow-lg"
          role="alert"
        >
          <span className="text-sm font-medium">Transaction deleted</span>
          <button
            onClick={undoDelete}
            className="text-sm font-bold text-indigo-400 dark:text-indigo-600 hover:underline"
          >
            Undo
          </button>
        </div>
      )}
    </div>
  );
};

export default App;
