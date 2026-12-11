import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Plus,
  Search,
  Table2,
  Trash2,
} from 'lucide-react';
import { isNumericColumn } from '../lib/templates.ts';
import type { SheetRow } from '../types.ts';

interface SheetLedgerProps {
  tabName: string;
  headers: string[];
  rows: SheetRow[];
  isLoading: boolean;
  error: string | null;
  highlightedRowNumbers: number[];
  onRetryLoad: () => void;
  onFocusAgent: () => void;
  onRequestInitHeaders: (headers: string[]) => void;
  onRequestDeleteRow: (row: SheetRow) => void;
}

export function SheetLedger({
  tabName,
  headers,
  rows,
  isLoading,
  error,
  highlightedRowNumbers,
  onRetryLoad,
  onFocusAgent,
  onRequestInitHeaders,
  onRequestDeleteRow,
}: SheetLedgerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [initColumnsInput, setInitColumnsInput] = useState(
    'Date, Item, Category, Amount, Notes'
  );
  const [initError, setInitError] = useState<string | null>(null);

  const numericColumnFlags = useMemo(() => {
    return headers.map((header, idx) =>
      isNumericColumn(
        header,
        rows.map((r) => r.values[idx] ?? '')
      )
    );
  }, [headers, rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      row.values.some((cell) => cell.toLowerCase().includes(q))
    );
  }, [rows, searchQuery]);

  const handleInitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setInitError(null);
    const cols = initColumnsInput
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    if (cols.length === 0) {
      setInitError('Enter at least one column header separated by commas.');
      return;
    }
    onRequestInitHeaders(cols);
  };

  return (
    <section
      aria-label="Live Spreadsheet Ledger"
      className="flex flex-col h-full bg-[#f8fafc] min-h-0"
    >
      <div className="px-5 py-3.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-semibold text-slate-900 truncate">
            Live Sheet Ledger
          </h2>
          <p className="text-xs text-slate-500 tabular-nums">
            {rows.length} {rows.length === 1 ? 'row' : 'rows'} · {headers.length}{' '}
            {headers.length === 1 ? 'column' : 'columns'}
            {searchQuery.trim() && ` · ${filteredRows.length} matching`}
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter records..."
            aria-label="Filter spreadsheet records"
            className="w-full h-9 pl-8 pr-3 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-emerald-700 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
          />
        </div>
      </div>

      <div className="flex-1 overflow-auto min-h-0">
        {error ? (
          <div className="p-6">
            <div
              role="alert"
              className="bg-white border border-red-200 rounded-md p-5 max-w-lg space-y-3"
            >
              <div className="flex items-start gap-2.5 text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="text-sm font-medium">
                  Could not load sheet data
                </div>
              </div>
              <p className="text-sm text-slate-600">{error}</p>
              <button
                type="button"
                onClick={onRetryLoad}
                className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
              >
                Retry Loading
              </button>
            </div>
          </div>
        ) : isLoading ? (
          <div className="bg-white">
            <div className="h-10 border-b border-slate-200 bg-slate-50 px-5 flex items-center gap-6">
              {[80, 130, 110, 90, 140].map((w, idx) => (
                <div
                  key={idx}
                  style={{ width: w }}
                  className="h-3 bg-slate-200 rounded animate-pulse"
                />
              ))}
            </div>
            {Array.from({ length: 8 }).map((_, rowIdx) => (
              <div
                key={rowIdx}
                className="h-10 border-b border-slate-100 px-5 flex items-center gap-6"
              >
                {[80, 130, 110, 90, 140].map((w, idx) => (
                  <div
                    key={idx}
                    style={{ width: w }}
                    className="h-3 bg-slate-100 rounded animate-pulse"
                  />
                ))}
              </div>
            ))}
          </div>
        ) : headers.length === 0 ? (
          <div className="p-8 max-w-xl">
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div className="flex items-center gap-2.5 text-slate-900">
                <Table2 className="w-5 h-5 text-emerald-700" />
                <h3 className="font-display text-base font-semibold">
                  Initialize columns for &ldquo;{tabName}&rdquo;
                </h3>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Row 1 of this tab is currently empty. Add column headers so the
                entry agent knows how to map your inputs into structured rows.
              </p>
              <form onSubmit={handleInitSubmit} className="space-y-3">
                <div>
                  <label
                    htmlFor="init-headers-input"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Row 1 headers (comma-separated)
                  </label>
                  <input
                    id="init-headers-input"
                    type="text"
                    value={initColumnsInput}
                    onChange={(e) => setInitColumnsInput(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 font-mono focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>
                {initError && (
                  <p role="alert" className="text-xs text-red-700">
                    {initError}
                  </p>
                )}
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Review &amp; Write Headers</span>
                </button>
              </form>
            </div>
          </div>
        ) : rows.length === 0 ? (
          <div className="bg-white h-full flex flex-col">
            <div className="overflow-x-auto border-b border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600">
                    <th className="w-12 py-2.5 px-3 font-mono font-medium text-slate-400 border-r border-slate-200 text-right">
                      #
                    </th>
                    {headers.map((header, idx) => (
                      <th
                        key={header + idx}
                        className={`py-2.5 px-3.5 font-medium whitespace-nowrap ${
                          numericColumnFlags[idx] ? 'text-right' : 'text-left'
                        }`}
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
              </table>
            </div>
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
              <h3 className="font-display text-base font-semibold text-slate-900">
                No entries in {tabName} yet
              </h3>
              <p className="text-sm text-slate-600 mt-1 max-w-sm">
                Describe your first record in the Entry Agent panel. Once you
                confirm, it will append to row 2 and appear here immediately.
              </p>
              <button
                type="button"
                onClick={onFocusAgent}
                className="mt-5 px-4 py-2 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-md transition-colors whitespace-nowrap"
              >
                Log First Entry
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white min-w-full">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="w-12 py-2.5 px-3 font-mono font-medium text-slate-400 border-r border-slate-200 text-right tabular-nums">
                    #
                  </th>
                  {headers.map((header, idx) => (
                    <th
                      key={header + idx}
                      className={`py-2.5 px-3.5 font-medium whitespace-nowrap ${
                        numericColumnFlags[idx] ? 'text-right' : 'text-left'
                      }`}
                    >
                      {header}
                    </th>
                  ))}
                  <th className="w-10 py-2.5 px-2" aria-label="Row actions" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-800">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={headers.length + 2}
                      className="py-10 px-6 text-center text-sm text-slate-500"
                    >
                      No rows match &ldquo;{searchQuery}&rdquo;.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => {
                    const isHighlighted = highlightedRowNumbers.includes(
                      row.rowNumber
                    );
                    return (
                      <tr
                        key={row.rowNumber}
                        className={`group transition-colors ${
                          isHighlighted
                            ? 'bg-emerald-50/80'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono text-slate-400 border-r border-slate-200 text-right tabular-nums select-none">
                          {row.rowNumber}
                        </td>
                        {row.values.map((cell, cIdx) => {
                          const isNumeric = numericColumnFlags[cIdx];
                          return (
                            <td
                              key={cIdx}
                              title={cell}
                              className={`py-2.5 px-3.5 max-w-[260px] truncate ${
                                isNumeric
                                  ? 'text-right font-mono tabular-nums text-slate-900'
                                  : 'text-left text-slate-800'
                              }`}
                            >
                              {cell || <span className="text-slate-300">—</span>}
                            </td>
                          );
                        })}
                        <td className="py-1.5 px-2 text-right">
                          <button
                            type="button"
                            onClick={() => onRequestDeleteRow(row)}
                            aria-label={`Delete row ${row.rowNumber}`}
                            title={`Delete row ${row.rowNumber}`}
                            className="p-1.5 text-slate-300 hover:text-red-600 focus-visible:text-red-600 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 rounded transition-opacity"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
