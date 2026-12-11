import { useState } from 'react';
import {
  ArrowRight,
  FileSpreadsheet,
  Link2,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { extractSpreadsheetId } from '../lib/sheetsApi.ts';
import { SHEET_TEMPLATES } from '../lib/templates.ts';
import type { RecentSheetRef } from '../types.ts';

interface ConnectSheetPanelProps {
  mode: 'page' | 'modal';
  recentSheets: RecentSheetRef[];
  isConnecting: boolean;
  error: string | null;
  onConnectById: (spreadsheetId: string) => Promise<void>;
  onRequestCreateSheet: (params: {
    title: string;
    tabName: string;
    headers: string[];
  }) => void;
  onRemoveRecent: (spreadsheetId: string) => void;
  onClose?: () => void;
}

export function ConnectSheetPanel({
  mode,
  recentSheets,
  isConnecting,
  error,
  onConnectById,
  onRequestCreateSheet,
  onRemoveRecent,
  onClose,
}: ConnectSheetPanelProps) {
  const [activeTab, setActiveTab] = useState<'connect' | 'create'>(
    recentSheets.length > 0 ? 'connect' : 'create'
  );
  const [sheetInput, setSheetInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    SHEET_TEMPLATES[0].id
  );
  const [newTitle, setNewTitle] = useState(SHEET_TEMPLATES[0].name);
  const [newTabName, setNewTabName] = useState(SHEET_TEMPLATES[0].tabName);
  const [columnsText, setColumnsText] = useState(
    SHEET_TEMPLATES[0].columns.join(', ')
  );
  const [createError, setCreateError] = useState<string | null>(null);

  const handleSelectTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId);
    setCreateError(null);
    if (templateId === 'custom') {
      setNewTitle('Custom Entry Log');
      setNewTabName('Entries');
      setColumnsText('Date, Title, Category, Value, Notes');
      return;
    }
    const tpl = SHEET_TEMPLATES.find((t) => t.id === templateId);
    if (tpl) {
      setNewTitle(tpl.name);
      setNewTabName(tpl.tabName);
      setColumnsText(tpl.columns.join(', '));
    }
  };

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInputError(null);
    const id = extractSpreadsheetId(sheetInput);
    if (!id) {
      setInputError(
        'Enter a valid Google Sheets URL (docs.google.com/spreadsheets/d/...) or Spreadsheet ID.'
      );
      return;
    }
    await onConnectById(id);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    const trimmedTitle = newTitle.trim();
    const trimmedTab = newTabName.trim() || 'Entries';
    const parsedHeaders = columnsText
      .split(',')
      .map((col) => col.trim())
      .filter(Boolean);

    if (!trimmedTitle) {
      setCreateError('Enter a spreadsheet title.');
      return;
    }
    if (parsedHeaders.length === 0) {
      setCreateError('Specify at least one column header separated by commas.');
      return;
    }

    onRequestCreateSheet({
      title: trimmedTitle,
      tabName: trimmedTab,
      headers: parsedHeaders,
    });
  };

  const parsedPreviewCols = columnsText
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);

  const content = (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden w-full max-w-3xl">
      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            {mode === 'modal' ? 'Switch or Create Spreadsheet' : 'Connect a Google Sheet'}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Create a structured spreadsheet in your Google account or link an existing one by URL.
          </p>
        </div>
        {mode === 'modal' && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close spreadsheet dialog"
            className="p-2 text-slate-400 hover:text-slate-700 rounded-md transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="px-6 pt-5">
        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'create'}
            onClick={() => setActiveTab('create')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
              activeTab === 'create'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Plus className="w-4 h-4" />
            Create New Sheet
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'connect'}
            onClick={() => setActiveTab('connect')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
              activeTab === 'connect'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Link2 className="w-4 h-4" />
            Connect Existing URL
          </button>
        </div>
      </div>

      <div className="p-6">
        {error && (
          <div
            role="alert"
            className="mb-5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-4 py-3"
          >
            {error}
          </div>
        )}

        {activeTab === 'create' ? (
          <form onSubmit={handleCreateSubmit} className="space-y-5">
            <div>
              <p className="text-xs font-medium text-slate-600 mb-2.5">
                Starter schema
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {SHEET_TEMPLATES.map((tpl) => {
                  const active = selectedTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectTemplate(tpl.id)}
                      className={`text-left px-3.5 py-3 rounded-md border transition-colors ${
                        active
                          ? 'border-emerald-700 bg-emerald-50/50 text-slate-900'
                          : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <div className="text-sm font-semibold text-slate-900">
                        {tpl.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                        {tpl.description}
                      </div>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => handleSelectTemplate('custom')}
                  className={`text-left px-3.5 py-3 rounded-md border transition-colors ${
                    selectedTemplateId === 'custom'
                      ? 'border-emerald-700 bg-emerald-50/50 text-slate-900'
                      : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <div className="text-sm font-semibold text-slate-900">
                    Custom Columns
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Define your own headers for any domain or tracker.
                  </div>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="new-sheet-title"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Spreadsheet title
                </label>
                <input
                  id="new-sheet-title"
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., Q4 Expense Ledger"
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>
              <div>
                <label
                  htmlFor="new-sheet-tab"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  First tab name
                </label>
                <input
                  id="new-sheet-tab"
                  type="text"
                  value={newTabName}
                  onChange={(e) => setNewTabName(e.target.value)}
                  placeholder="e.g., Expenses"
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="new-sheet-columns"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Column headers (comma-separated)
              </label>
              <input
                id="new-sheet-columns"
                type="text"
                value={columnsText}
                onChange={(e) => setColumnsText(e.target.value)}
                placeholder="Date, Vendor, Category, Amount, Notes"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 font-mono focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
              />
              <p className="text-xs text-slate-500 mt-1.5">
                {parsedPreviewCols.length} columns:{' '}
                {parsedPreviewCols.join(' · ') || 'None'}
              </p>
            </div>

            {createError && (
              <p role="alert" className="text-sm text-red-700">
                {createError}
              </p>
            )}

            <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200">
              {mode === 'modal' && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={isConnecting}
                className="px-4 py-2 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2 disabled:opacity-60"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Review &amp; Create Sheet</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-6">
            <form onSubmit={handleConnectSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="existing-sheet-url"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Google Sheets URL or Spreadsheet ID
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    id="existing-sheet-url"
                    type="text"
                    value={sheetInput}
                    onChange={(e) => {
                      setSheetInput(e.target.value);
                      setInputError(null);
                    }}
                    placeholder="https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit"
                    className="flex-1 h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 font-mono focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                  />
                  <button
                    type="submit"
                    disabled={isConnecting || !sheetInput.trim()}
                    className="h-10 px-4 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isConnecting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ArrowRight className="w-4 h-4" />
                    )}
                    <span>{isConnecting ? 'Connecting...' : 'Connect Sheet'}</span>
                  </button>
                </div>
                {inputError && (
                  <p role="alert" className="text-xs text-red-700 mt-1.5">
                    {inputError}
                  </p>
                )}
                <p className="text-xs text-slate-500 mt-1.5">
                  Reads row 1 column headers and tab names automatically from your live sheet.
                </p>
              </div>
            </form>

            {recentSheets.length > 0 && (
              <div className="border-t border-slate-200 pt-5">
                <p className="text-xs font-medium text-slate-600 mb-2.5">
                  Recently connected
                </p>
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-md overflow-hidden">
                  {recentSheets.map((item) => (
                    <div
                      key={item.spreadsheetId}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 bg-white hover:bg-slate-50 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onConnectById(item.spreadsheetId)}
                        disabled={isConnecting}
                        className="flex-1 text-left min-w-0 flex items-center gap-3 disabled:opacity-50"
                      >
                        <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            {item.title}
                          </div>
                          <div className="text-xs text-slate-500 font-mono truncate">
                            {item.spreadsheetId}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveRecent(item.spreadsheetId)}
                        aria-label={`Remove ${item.title} from recents`}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-md transition-colors shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (mode === 'modal') {
    return (
      <div
        className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4"
        role="dialog"
        aria-modal="true"
      >
        {content}
      </div>
    );
  }

  return (
    <div className="flex-1 flex items-center justify-center p-6 lg:p-10">
      {content}
    </div>
  );
}
