export interface SheetTabInfo {
  sheetId: number;
  title: string;
  index: number;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetMeta {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: SheetTabInfo[];
}

export interface SheetRow {
  rowNumber: number;
  values: string[];
}

export interface RecentSheetRef {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  lastUsedAt: string;
}

export interface StagedField {
  column: string;
  value: string;
}

export interface StagedRecord {
  id: string;
  summary: string;
  fields: StagedField[];
  note?: string;
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  records?: StagedRecord[];
  missingFields?: string[];
  loggedInfo?: {
    rowCount: number;
    updatedRange: string;
    loggedAt: string;
  };
  error?: boolean;
}

export interface AgentParseResponse {
  action: 'stage_records' | 'clarify' | 'answer_only';
  reply: string;
  records: Array<{
    summary: string;
    fields: StagedField[];
    note?: string;
  }>;
  missingFields: string[];
}

export interface SheetTemplate {
  id: string;
  name: string;
  tabName: string;
  description: string;
  columns: string[];
  samplePrompt: string;
}

export interface PendingConfirmation {
  type: 'append_records' | 'create_sheet' | 'init_headers' | 'delete_row';
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  details: Array<{ label: string; value: string }>;
  previewRows?: {
    headers: string[];
    rows: string[][];
  };
  onConfirm: () => Promise<void>;
}
