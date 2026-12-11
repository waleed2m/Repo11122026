import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  CheckCircle2,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { buildDynamicSuggestions } from '../lib/templates.ts';
import type { AgentMessage, StagedRecord } from '../types.ts';

interface AgentPanelProps {
  tabName: string;
  headers: string[];
  messages: AgentMessage[];
  isThinking: boolean;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  onSendMessage: (text: string) => Promise<void>;
  onUpdateStagedField: (
    messageId: string,
    recordId: string,
    column: string,
    value: string
  ) => void;
  onRemoveStagedRecord: (messageId: string, recordId: string) => void;
  onAddBlankStagedRecord: (messageId: string) => void;
  onRequestLogRecords: (messageId: string, records: StagedRecord[]) => void;
  onClearThread: () => void;
}

export function AgentPanel({
  tabName,
  headers,
  messages,
  isThinking,
  inputRef,
  onSendMessage,
  onUpdateStagedField,
  onRemoveStagedRecord,
  onAddBlankStagedRecord,
  onRequestLogRecords,
  onClearThread,
}: AgentPanelProps) {
  const [draft, setDraft] = useState('');
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  const suggestions = buildDynamicSuggestions(headers);
  const hasHeaders = headers.length > 0;

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isThinking || !hasHeaders) return;
    setDraft('');
    await onSendMessage(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  return (
    <section
      aria-label="Entry Record Agent"
      className="flex flex-col h-full bg-white border-b lg:border-b-0 lg:border-r border-slate-200 min-h-0"
    >
      <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-semibold text-slate-900 truncate">
            Entry Agent
          </h2>
          <p className="text-xs text-slate-500 truncate">
            {hasHeaders
              ? `Maps natural language to ${headers.length} columns in ${tabName}`
              : `Waiting for column headers in ${tabName}`}
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClearThread}
            disabled={isThinking}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>New Thread</span>
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6 min-h-0">
        {messages.length === 0 ? (
          <div className="space-y-6 pt-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Describe an entry to log
              </h3>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                Write a sentence, paste receipt details, or list multiple items at
                once. The agent extracts fields into{' '}
                <span className="font-medium text-slate-900">{tabName}</span> for
                you to review before appending.
              </p>
            </div>

            {hasHeaders ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500">
                  Example inputs
                </p>
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-md overflow-hidden">
                  {suggestions.map((promptText, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setDraft(promptText);
                        inputRef.current?.focus();
                      }}
                      className="w-full text-left px-3.5 py-2.5 text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                    >
                      {promptText}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-4 py-3 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  This tab has no row 1 column headers yet. Set up your columns
                  in the ledger panel on the right to start extracting entries.
                </span>
              </div>
            )}
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="space-y-3">
              <div className="flex items-baseline justify-between gap-4 text-xs text-slate-500">
                <span className="font-medium text-slate-800">
                  {msg.role === 'user' ? 'You' : 'Entry Agent'}
                </span>
                <span className="font-mono tabular-nums">{msg.timestamp}</span>
              </div>

              {msg.error ? (
                <div
                  role="alert"
                  className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3.5 py-2.5 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{msg.text}</span>
                </div>
              ) : (
                <p
                  className={`text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-3.5 py-2.5'
                      : 'text-slate-700'
                  }`}
                >
                  {msg.text}
                </p>
              )}

              {msg.missingFields && msg.missingFields.length > 0 && !msg.loggedInfo && (
                <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2 flex items-start gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    Check blank or inferred fields:{' '}
                    <span className="font-medium">
                      {msg.missingFields.join(', ')}
                    </span>
                  </span>
                </div>
              )}

              {msg.loggedInfo ? (
                <div className="border border-emerald-200 bg-emerald-50/60 rounded-md px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs text-emerald-900">
                  <span className="inline-flex items-center gap-2 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    Logged {msg.loggedInfo.rowCount}{' '}
                    {msg.loggedInfo.rowCount === 1 ? 'entry' : 'entries'} to{' '}
                    <span className="font-mono">{msg.loggedInfo.updatedRange}</span>
                  </span>
                  <span className="font-mono tabular-nums text-emerald-700 shrink-0">
                    {msg.loggedInfo.loggedAt}
                  </span>
                </div>
              ) : (
                msg.records &&
                msg.records.length > 0 && (
                  <div className="border border-slate-200 rounded-md overflow-hidden bg-slate-50/60">
                    <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-slate-800">
                        Staged for {tabName} · {msg.records.length}{' '}
                        {msg.records.length === 1 ? 'row' : 'rows'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onAddBlankStagedRecord(msg.id)}
                        className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add row
                      </button>
                    </div>

                    <div className="divide-y divide-slate-200">
                      {msg.records.map((rec, recIdx) => (
                        <div key={rec.id} className="p-3.5 bg-white space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 truncate">
                                <span className="font-mono text-slate-400 mr-1.5 tabular-nums">
                                  #{recIdx + 1}
                                </span>
                                {rec.summary}
                              </div>
                              {rec.note && (
                                <div className="text-xs text-slate-500 mt-0.5">
                                  {rec.note}
                                </div>
                              )}
                            </div>
                            {msg.records && msg.records.length > 1 && (
                              <button
                                type="button"
                                onClick={() => onRemoveStagedRecord(msg.id, rec.id)}
                                aria-label={`Remove staged row ${recIdx + 1}`}
                                className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {rec.fields.map((field) => (
                              <label
                                key={field.column}
                                className="block space-y-1 min-w-0"
                              >
                                <span className="block text-[11px] font-medium text-slate-500 truncate">
                                  {field.column}
                                </span>
                                <input
                                  type="text"
                                  value={field.value}
                                  onChange={(e) =>
                                    onUpdateStagedField(
                                      msg.id,
                                      rec.id,
                                      field.column,
                                      e.target.value
                                    )
                                  }
                                  placeholder="—"
                                  className="w-full h-8 px-2.5 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-emerald-700 rounded text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                                />
                              </label>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="px-3.5 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                      <span className="text-xs text-slate-500">
                        Edit cells inline or reply to revise
                      </span>
                      <button
                        type="button"
                        onClick={() => onRequestLogRecords(msg.id, msg.records!)}
                        className="px-3.5 py-2 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-md transition-colors whitespace-nowrap shrink-0"
                      >
                        Review &amp; Log{' '}
                        {msg.records.length === 1
                          ? 'Entry'
                          : `${msg.records.length} Entries`}
                      </button>
                    </div>
                  </div>
                )
              )}
            </div>
          ))
        )}

        {isThinking && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
            <span>Extracting structured record for {tabName}...</span>
          </div>
        )}

        <div ref={scrollEndRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-4 border-t border-slate-200 bg-slate-50/70 shrink-0"
      >
        <div className="flex items-end gap-2 bg-white border border-slate-300 focus-within:border-emerald-700 focus-within:ring-2 focus-within:ring-emerald-700/15 rounded-md p-2 transition-colors">
          <textarea
            ref={inputRef}
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={!hasHeaders || isThinking}
            placeholder={
              hasHeaders
                ? `Describe an entry for ${tabName} (Press Enter to send, Shift+Enter for new line)...`
                : 'Add column headers in the ledger panel first...'
            }
            className="flex-1 resize-none bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none px-1.5 py-1 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!draft.trim() || !hasHeaders || isThinking}
            aria-label="Send entry to agent"
            className="h-9 px-3.5 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 disabled:opacity-45"
          >
            {isThinking ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ArrowUp className="w-3.5 h-3.5" />
            )}
            <span>Send</span>
          </button>
        </div>
      </form>
    </section>
  );
}
