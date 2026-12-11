import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ChevronRight,
  ExternalLink,
  FileSpreadsheet,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Table2,
  X,
} from 'lucide-react';
import {
  clearCachedToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './lib/googleAuth.ts';
import {
  appendSheetRows,
  createSpreadsheet,
  deleteSheetRow,
  fetchSheetValues,
  fetchSpreadsheetMetadata,
  initializeSheetHeaders,
  SheetsApiError,
} from './lib/sheetsApi.ts';
import {
  loadRecentSheets,
  removeRecentSheet,
  saveRecentSheet,
} from './lib/templates.ts';
import { AuthGate } from './components/AuthGate.tsx';
import { ConnectSheetPanel } from './components/ConnectSheetPanel.tsx';
import { AgentPanel } from './components/AgentPanel.tsx';
import { SheetLedger } from './components/SheetLedger.tsx';
import { ConfirmModal } from './components/ConfirmModal.tsx';
import type {
  AgentMessage,
  AgentParseResponse,
  PendingConfirmation,
  RecentSheetRef,
  SheetRow,
  SpreadsheetMeta,
  StagedRecord,
} from './types.ts';

function formatShortTime(date = new Date()): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [returningEmail, setReturningEmail] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [recentSheets, setRecentSheets] = useState<RecentSheetRef[]>(() =>
    loadRecentSheets()
  );
  const [spreadsheet, setSpreadsheet] = useState<SpreadsheetMeta | null>(null);
  const [activeTabName, setActiveTabName] = useState<string>('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<SheetRow[]>([]);
  const [isConnectingSheet, setIsConnectingSheet] = useState(false);
  const [isLoadingRows, setIsLoadingRows] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [isAgentThinking, setIsAgentThinking] = useState(false);
  const [highlightedRowNumbers, setHighlightedRowNumbers] = useState<number[]>([]);
  const [pendingConfirmation, setPendingConfirmation] =
    useState<PendingConfirmation | null>(null);

  const agentInputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser) => {
        setUser(authedUser);
        setReturningEmail(null);
        setNeedsAuth(false);
        setAuthReady(true);
      },
      (previousUser) => {
        setUser(null);
        setReturningEmail(previousUser?.email ?? null);
        setNeedsAuth(true);
        setAuthReady(true);
      }
    );
    return unsubscribe;
  }, []);

  const handleAuthExpiry = useCallback((err: unknown): boolean => {
    if (err instanceof SheetsApiError && err.authExpired) {
      clearCachedToken();
      setAuthError(err.message);
      setNeedsAuth(true);
      return true;
    }
    return false;
  }, []);

  const loadTabData = useCallback(
    async (spreadsheetId: string, tabName: string) => {
      const token = getAccessToken();
      if (!token) {
        setNeedsAuth(true);
        return;
      }

      setIsLoadingRows(true);
      setSheetError(null);
      try {
        const result = await fetchSheetValues(spreadsheetId, tabName, token);
        setHeaders(result.headers);
        setRows(result.rows);
      } catch (err: unknown) {
        if (!handleAuthExpiry(err)) {
          setSheetError(
            err instanceof Error ? err.message : 'Failed to load spreadsheet rows.'
          );
        }
      } finally {
        setIsLoadingRows(false);
      }
    },
    [handleAuthExpiry]
  );

  const connectSpreadsheetById = useCallback(
    async (spreadsheetId: string) => {
      const token = getAccessToken();
      if (!token) {
        setNeedsAuth(true);
        return;
      }

      setIsConnectingSheet(true);
      setConnectError(null);
      setSheetError(null);
      try {
        const meta = await fetchSpreadsheetMetadata(spreadsheetId, token);
        const firstTab = meta.sheets[0]?.title ?? '';
        setSpreadsheet(meta);
        setActiveTabName(firstTab);
        setMessages([]);
        setHighlightedRowNumbers([]);
        setShowConnectModal(false);
        setMobileNavOpen(false);

        const updatedRecents = saveRecentSheet({
          spreadsheetId: meta.spreadsheetId,
          title: meta.title,
          spreadsheetUrl: meta.spreadsheetUrl,
          lastUsedAt: new Date().toISOString(),
        });
        setRecentSheets(updatedRecents);

        if (firstTab) {
          await loadTabData(meta.spreadsheetId, firstTab);
        }
      } catch (err: unknown) {
        if (!handleAuthExpiry(err)) {
          setConnectError(
            err instanceof Error
              ? err.message
              : 'Could not connect to that spreadsheet.'
          );
        }
      } finally {
        setIsConnectingSheet(false);
      }
    },
    [handleAuthExpiry, loadTabData]
  );

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setReturningEmail(null);
      setNeedsAuth(false);

      // Re-sync currently open spreadsheet if user re-authenticated after expiry
      if (spreadsheet && activeTabName) {
        await loadTabData(spreadsheet.spreadsheetId, activeTabName);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Google sign-in failed.';
      setAuthError(message);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setReturningEmail(null);
    setSpreadsheet(null);
    setActiveTabName('');
    setHeaders([]);
    setRows([]);
    setMessages([]);
    setNeedsAuth(true);
  };

  const handleSelectTab = async (tabName: string) => {
    if (!spreadsheet || tabName === activeTabName) return;
    setActiveTabName(tabName);
    setMessages([]);
    setHighlightedRowNumbers([]);
    setMobileNavOpen(false);
    await loadTabData(spreadsheet.spreadsheetId, tabName);
  };

  const handleRequestCreateSheet = (params: {
    title: string;
    tabName: string;
    headers: string[];
  }) => {
    setPendingConfirmation({
      type: 'create_sheet',
      title: `Create new Google Sheet "${params.title}"?`,
      description:
        'This creates a new spreadsheet in your Google account and initializes row 1 with the column headers below.',
      confirmLabel: 'Confirm & Create Sheet',
      details: [
        { label: 'Spreadsheet Title', value: params.title },
        { label: 'Initial Tab', value: params.tabName },
      ],
      previewRows: {
        headers: params.headers,
        rows: [params.headers.map(() => '(ready for entries)')],
      },
      onConfirm: async () => {
        const token = getAccessToken();
        if (!token) {
          setPendingConfirmation(null);
          setNeedsAuth(true);
          return;
        }
        try {
          const meta = await createSpreadsheet(
            params.title,
            params.tabName,
            params.headers,
            token
          );
          const firstTab = meta.sheets[0]?.title ?? params.tabName;
          setSpreadsheet(meta);
          setActiveTabName(firstTab);
          setMessages([]);
          setHighlightedRowNumbers([]);
          setShowConnectModal(false);
          setPendingConfirmation(null);

          const updatedRecents = saveRecentSheet({
            spreadsheetId: meta.spreadsheetId,
            title: meta.title,
            spreadsheetUrl: meta.spreadsheetUrl,
            lastUsedAt: new Date().toISOString(),
          });
          setRecentSheets(updatedRecents);
          await loadTabData(meta.spreadsheetId, firstTab);
        } catch (err: unknown) {
          if (handleAuthExpiry(err)) {
            setPendingConfirmation(null);
            return;
          }
          throw err;
        }
      },
    });
  };

  const handleRequestInitHeaders = (newHeaders: string[]) => {
    if (!spreadsheet || !activeTabName) return;
    setPendingConfirmation({
      type: 'init_headers',
      title: `Write column headers to "${activeTabName}"?`,
      description: `This writes ${newHeaders.length} column headers into row 1 of "${spreadsheet.title}" (${activeTabName}).`,
      confirmLabel: 'Confirm & Write Headers',
      details: [
        { label: 'Spreadsheet', value: spreadsheet.title },
        { label: 'Target Range', value: `${activeTabName}!A1` },
      ],
      previewRows: {
        headers: newHeaders,
        rows: [newHeaders],
      },
      onConfirm: async () => {
        const token = getAccessToken();
        if (!token) {
          setPendingConfirmation(null);
          setNeedsAuth(true);
          return;
        }
        try {
          await initializeSheetHeaders(
            spreadsheet.spreadsheetId,
            activeTabName,
            newHeaders,
            token
          );
          setPendingConfirmation(null);
          await loadTabData(spreadsheet.spreadsheetId, activeTabName);
        } catch (err: unknown) {
          if (handleAuthExpiry(err)) {
            setPendingConfirmation(null);
            return;
          }
          throw err;
        }
      },
    });
  };

  const handleSendMessage = async (text: string) => {
    if (!spreadsheet || !activeTabName) return;

    const userMsg: AgentMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text,
      timestamp: formatShortTime(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setIsAgentThinking(true);

    // Find latest unlogged staged records so conversational edits work seamlessly
    const latestStaged = [...messages]
      .reverse()
      .find((m) => m.role === 'assistant' && !m.loggedInfo && m.records?.length)
      ?.records;

    try {
      const response = await fetch('/api/agent/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({ role: m.role, text: m.text })),
          columns: headers,
          sheetTitle: spreadsheet.title,
          tabName: activeTabName,
          recentRows: rows.slice(-6).map((r) => r.values),
          stagedRecords: latestStaged?.map((r) => ({
            summary: r.summary,
            fields: r.fields,
            note: r.note,
          })),
          todayIso: getLocalTodayIso(),
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(
          payload?.error || 'Could not process your entry with the agent.'
        );
      }

      const data = payload as AgentParseResponse;
      const staged: StagedRecord[] = (data.records ?? []).map((rec, idx) => ({
        id: `rec-${Date.now()}-${idx}`,
        summary: rec.summary,
        fields: rec.fields,
        note: rec.note,
      }));

      const assistantMsg: AgentMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        timestamp: formatShortTime(),
        records: staged.length > 0 ? staged : undefined,
        missingFields: data.missingFields?.length ? data.missingFields : undefined,
      };

      // If new staged records supersede an older unlogged staging block, clear the old block's pending buttons
      setMessages((prev) => {
        const cleaned =
          staged.length > 0
            ? prev.map((m) =>
                m.role === 'assistant' && !m.loggedInfo && m.records?.length
                  ? { ...m, records: undefined }
                  : m
              )
            : prev;
        return [...cleaned, assistantMsg];
      });
    } catch (err: unknown) {
      const errorMsg: AgentMessage = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to reach the entry agent. Please try again.',
        timestamp: formatShortTime(),
        error: true,
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsAgentThinking(false);
    }
  };

  const handleUpdateStagedField = (
    messageId: string,
    recordId: string,
    column: string,
    value: string
  ) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== messageId || !m.records) return m;
        return {
          ...m,
          records: m.records.map((rec) => {
            if (rec.id !== recordId) return rec;
            return {
              ...rec,
              fields: rec.fields.map((f) =>
                f.column === column ? { ...f, value } : f
              ),
            };
          }),
        };
      })
    );
  };

  const handleRemoveStagedRecord = (messageId: string, recordId: string) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== messageId || !m.records) return m;
        return {
          ...m,
          records: m.records.filter((r) => r.id !== recordId),
        };
      })
    );
  };

  const handleAddBlankStagedRecord = (messageId: string) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== messageId || !m.records) return m;
        const blankRecord: StagedRecord = {
          id: `rec-${Date.now()}-manual`,
          summary: 'Manual Entry',
          fields: headers.map((col) => ({
            column: col,
            value: col.toLowerCase().includes('date') ? getLocalTodayIso() : '',
          })),
        };
        return {
          ...m,
          records: [...m.records, blankRecord],
        };
      })
    );
  };

  const handleRequestLogRecords = (
    messageId: string,
    recordsToLog: StagedRecord[]
  ) => {
    if (!spreadsheet || !activeTabName || recordsToLog.length === 0) return;

    const matrix = recordsToLog.map((rec) =>
      headers.map((col) => rec.fields.find((f) => f.column === col)?.value ?? '')
    );

    setPendingConfirmation({
      type: 'append_records',
      title: `Append ${recordsToLog.length} ${
        recordsToLog.length === 1 ? 'entry record' : 'entry records'
      } to Google Sheets?`,
      description: `Confirming will write ${recordsToLog.length} new ${
        recordsToLog.length === 1 ? 'row' : 'rows'
      } to the end of "${activeTabName}" in "${spreadsheet.title}".`,
      confirmLabel:
        recordsToLog.length === 1
          ? 'Confirm & Log Entry'
          : `Confirm & Log ${recordsToLog.length} Entries`,
      details: [
        { label: 'Spreadsheet', value: spreadsheet.title },
        { label: 'Target Tab', value: activeTabName },
        {
          label: 'Rows to Append',
          value: String(recordsToLog.length),
        },
        {
          label: 'Insertion Position',
          value: `Starting at row ${rows.length + 2}`,
        },
      ],
      previewRows: {
        headers,
        rows: matrix,
      },
      onConfirm: async () => {
        const token = getAccessToken();
        if (!token) {
          setPendingConfirmation(null);
          setNeedsAuth(true);
          return;
        }
        try {
          const previousRowCount = rows.length;
          const result = await appendSheetRows(
            spreadsheet.spreadsheetId,
            activeTabName,
            matrix,
            token
          );

          setMessages((prev) =>
            prev.map((m) =>
              m.id === messageId
                ? {
                    ...m,
                    loggedInfo: {
                      rowCount: result.updatedRows,
                      updatedRange: result.updatedRange,
                      loggedAt: formatShortTime(),
                    },
                  }
                : m
            )
          );

          setPendingConfirmation(null);
          await loadTabData(spreadsheet.spreadsheetId, activeTabName);

          const newlyAddedNumbers = Array.from(
            { length: matrix.length },
            (_, i) => previousRowCount + 2 + i
          );
          setHighlightedRowNumbers(newlyAddedNumbers);
          window.setTimeout(() => setHighlightedRowNumbers([]), 6000);
        } catch (err: unknown) {
          if (handleAuthExpiry(err)) {
            setPendingConfirmation(null);
            return;
          }
          throw err;
        }
      },
    });
  };

  const handleRequestDeleteRow = (row: SheetRow) => {
    if (!spreadsheet || !activeTabName) return;
    const activeTabMeta = spreadsheet.sheets.find((s) => s.title === activeTabName);
    if (!activeTabMeta) return;

    setPendingConfirmation({
      type: 'delete_row',
      title: `Delete row ${row.rowNumber} from "${activeTabName}"?`,
      description:
        'This permanently removes the selected row from your Google Sheet and shifts subsequent rows up.',
      confirmLabel: 'Confirm & Delete Row',
      destructive: true,
      details: [
        { label: 'Spreadsheet', value: spreadsheet.title },
        { label: 'Target Tab', value: activeTabName },
        { label: 'Row Number', value: `Row ${row.rowNumber}` },
      ],
      previewRows: {
        headers,
        rows: [row.values],
      },
      onConfirm: async () => {
        const token = getAccessToken();
        if (!token) {
          setPendingConfirmation(null);
          setNeedsAuth(true);
          return;
        }
        try {
          await deleteSheetRow(
            spreadsheet.spreadsheetId,
            activeTabMeta.sheetId,
            row.rowNumber,
            token
          );
          setPendingConfirmation(null);
          await loadTabData(spreadsheet.spreadsheetId, activeTabName);
        } catch (err: unknown) {
          if (handleAuthExpiry(err)) {
            setPendingConfirmation(null);
            return;
          }
          throw err;
        }
      },
    });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center text-sm text-slate-500">
        Loading workspace...
      </div>
    );
  }

  if (needsAuth) {
    return (
      <AuthGate
        onSignIn={handleSignIn}
        isSigningIn={isSigningIn}
        error={authError}
        returningEmail={returningEmail}
      />
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64 shrink-0">
      <div className="h-14 px-5 border-b border-slate-200 flex items-center justify-between shrink-0">
        <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
          SheetRelay
        </span>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-medium text-slate-500">
              Spreadsheet
            </span>
            <button
              type="button"
              onClick={() => {
                setConnectError(null);
                setShowConnectModal(true);
                setMobileNavOpen(false);
              }}
              className="text-xs font-medium text-emerald-800 hover:text-emerald-900 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{spreadsheet ? 'Switch' : 'Connect'}</span>
            </button>
          </div>

          {spreadsheet ? (
            <div className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-md">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                <span className="truncate" title={spreadsheet.title}>
                  {spreadsheet.title}
                </span>
              </div>
              <a
                href={spreadsheet.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-emerald-800 transition-colors"
              >
                <span>Open in Google Sheets</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ) : (
            <p className="px-1 text-xs text-slate-500">
              No spreadsheet connected yet.
            </p>
          )}
        </div>

        {spreadsheet && spreadsheet.sheets.length > 0 && (
          <div className="space-y-1.5">
            <div className="px-1 text-xs font-medium text-slate-500">
              Sheet Tabs
            </div>
            <nav className="space-y-0.5" aria-label="Sheet tabs">
              {spreadsheet.sheets.map((tab) => {
                const isActive = tab.title === activeTabName;
                return (
                  <button
                    key={tab.sheetId}
                    type="button"
                    onClick={() => handleSelectTab(tab.title)}
                    className={`w-full text-left px-3 py-2 rounded-md text-sm flex items-center gap-2 transition-colors ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-900 font-medium'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Table2
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{tab.title}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        )}

        {spreadsheet && headers.length > 0 && (
          <div className="space-y-1.5 border-t border-slate-200 pt-5">
            <div className="px-1 flex items-center justify-between text-xs text-slate-500">
              <span className="font-medium">Active Columns</span>
              <span className="font-mono tabular-nums">{headers.length}</span>
            </div>
            <ol className="space-y-1 px-1 text-xs text-slate-600">
              {headers.map((col, idx) => (
                <li key={col + idx} className="flex items-center gap-2 truncate">
                  <span className="font-mono text-[11px] text-slate-400 w-4 text-right tabular-nums shrink-0">
                    {idx + 1}
                  </span>
                  <span className="truncate" title={col}>
                    {col}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {recentSheets.length > 0 && (
          <div className="space-y-1.5 border-t border-slate-200 pt-5">
            <div className="px-1 text-xs font-medium text-slate-500">
              Recent Sheets
            </div>
            <div className="space-y-0.5">
              {recentSheets.slice(0, 4).map((ref) => {
                const isCurrent =
                  spreadsheet?.spreadsheetId === ref.spreadsheetId;
                return (
                  <button
                    key={ref.spreadsheetId}
                    type="button"
                    onClick={() => connectSpreadsheetById(ref.spreadsheetId)}
                    disabled={isCurrent || isConnectingSheet}
                    className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs truncate transition-colors ${
                      isCurrent
                        ? 'text-slate-400 cursor-default'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    {ref.title}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-slate-200 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-900 truncate">
              {user?.displayName || 'Google Account'}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {user?.email || ''}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-screen flex bg-[#f8fafc] text-slate-900 overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex h-full">{sidebarContent}</aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-30 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 h-full flex">{sidebarContent}</div>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <header className="h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open workspace navigation"
              className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-1.5 text-sm min-w-0">
              <span className="text-slate-500 whitespace-nowrap shrink-0 hidden sm:inline">
                Workspace
              </span>
              {spreadsheet ? (
                <>
                  <ChevronRight className="w-4 h-4 text-slate-300 shrink-0 hidden sm:inline" />
                  <span className="font-medium text-slate-900 truncate max-w-[180px] sm:max-w-[260px]">
                    {spreadsheet.title}
                  </span>
                  {activeTabName && (
                    <>
                      <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
                      <span className="text-slate-600 truncate max-w-[140px]">
                        {activeTabName}
                      </span>
                    </>
                  )}
                </>
              ) : (
                <>
                  <ChevronRight className="w-4 h-4 text-slate-300 shrink-0 hidden sm:inline" />
                  <span className="font-medium text-slate-900 truncate">
                    Select Spreadsheet
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {spreadsheet && (
              <button
                type="button"
                onClick={() =>
                  activeTabName &&
                  loadTabData(spreadsheet.spreadsheetId, activeTabName)
                }
                disabled={isLoadingRows}
                className="h-9 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isLoadingRows ? 'animate-spin' : ''}`}
                />
                <span>Refresh</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setConnectError(null);
                setShowConnectModal(true);
              }}
              className="h-9 px-3.5 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New or Switch Sheet</span>
            </button>
          </div>
        </header>

        {!spreadsheet ? (
          <main className="flex-1 overflow-y-auto">
            <ConnectSheetPanel
              mode="page"
              recentSheets={recentSheets}
              isConnecting={isConnectingSheet}
              error={connectError}
              onConnectById={connectSpreadsheetById}
              onRequestCreateSheet={handleRequestCreateSheet}
              onRemoveRecent={(id) => setRecentSheets(removeRecentSheet(id))}
            />
          </main>
        ) : (
          <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
            <div className="lg:col-span-5 h-full min-h-0 overflow-hidden">
              <AgentPanel
                tabName={activeTabName}
                headers={headers}
                messages={messages}
                isThinking={isAgentThinking}
                inputRef={agentInputRef}
                onSendMessage={handleSendMessage}
                onUpdateStagedField={handleUpdateStagedField}
                onRemoveStagedRecord={handleRemoveStagedRecord}
                onAddBlankStagedRecord={handleAddBlankStagedRecord}
                onRequestLogRecords={handleRequestLogRecords}
                onClearThread={() => setMessages([])}
              />
            </div>
            <div className="lg:col-span-7 h-full min-h-0 overflow-hidden">
              <SheetLedger
                tabName={activeTabName}
                headers={headers}
                rows={rows}
                isLoading={isLoadingRows}
                error={sheetError}
                highlightedRowNumbers={highlightedRowNumbers}
                onRetryLoad={() =>
                  loadTabData(spreadsheet.spreadsheetId, activeTabName)
                }
                onFocusAgent={() => agentInputRef.current?.focus()}
                onRequestInitHeaders={handleRequestInitHeaders}
                onRequestDeleteRow={handleRequestDeleteRow}
              />
            </div>
          </main>
        )}
      </div>

      {showConnectModal && (
        <ConnectSheetPanel
          mode="modal"
          recentSheets={recentSheets}
          isConnecting={isConnectingSheet}
          error={connectError}
          onConnectById={connectSpreadsheetById}
          onRequestCreateSheet={handleRequestCreateSheet}
          onRemoveRecent={(id) => setRecentSheets(removeRecentSheet(id))}
          onClose={() => setShowConnectModal(false)}
        />
      )}

      <ConfirmModal
        confirmation={pendingConfirmation}
        onCancel={() => setPendingConfirmation(null)}
      />
    </div>
  );
}
