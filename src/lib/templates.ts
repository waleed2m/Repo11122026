import type { RecentSheetRef, SheetTemplate } from '../types.ts';

export const SHEET_TEMPLATES: SheetTemplate[] = [
  {
    id: 'expenses',
    name: 'Expense Ledger',
    tabName: 'Expenses',
    description: 'Track vendor purchases, amounts, categories, and payment methods.',
    columns: ['Date', 'Vendor', 'Category', 'Amount', 'Payment Method', 'Notes'],
    samplePrompt:
      'Paid 48.50 at Blue Bottle Coffee for client breakfast on Corporate Visa today',
  },
  {
    id: 'crm',
    name: 'Client & Lead Intake',
    tabName: 'Leads',
    description: 'Capture incoming contacts, company details, deal values, and next steps.',
    columns: ['Date', 'Contact Name', 'Company', 'Email', 'Status', 'Deal Value', 'Next Step'],
    samplePrompt:
      'New lead Elena Rostova from Northwind Robotics (elena@northwind.io), qualified, estimated 18500, send proposal Friday',
  },
  {
    id: 'inventory',
    name: 'Inventory & Operations',
    tabName: 'Inventory Log',
    description: 'Record stock movements, SKU quantities, warehouse locations, and owners.',
    columns: ['Date', 'SKU / Item', 'Action', 'Quantity', 'Location', 'Owner', 'Notes'],
    samplePrompt:
      'Received 40 units of USB-C Dock Pro at Warehouse B checked in by Marcus, box seal intact',
  },
  {
    id: 'time',
    name: 'Time & Activity Log',
    tabName: 'Timesheet',
    description: 'Log project hours, tasks completed, billable status, and team member.',
    columns: ['Date', 'Project', 'Task', 'Hours', 'Billable', 'Owner', 'Notes'],
    samplePrompt:
      'Logged 3.5 billable hours on Atlas Redesign building checkout validation, and 1 hour non-billable sprint review',
  },
];

const RECENT_SHEETS_KEY = 'sheetrelay_recent_sheets_v1';

export function loadRecentSheets(): RecentSheetRef[] {
  try {
    const raw = localStorage.getItem(RECENT_SHEETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentSheetRef =>
          Boolean(item && typeof item.spreadsheetId === 'string' && typeof item.title === 'string')
      )
      .slice(0, 8);
  } catch {
    return [];
  }
}

export function saveRecentSheet(ref: RecentSheetRef): RecentSheetRef[] {
  const existing = loadRecentSheets().filter(
    (item) => item.spreadsheetId !== ref.spreadsheetId
  );
  const updated = [ref, ...existing].slice(0, 8);
  try {
    localStorage.setItem(RECENT_SHEETS_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage quota failures
  }
  return updated;
}

export function removeRecentSheet(spreadsheetId: string): RecentSheetRef[] {
  const updated = loadRecentSheets().filter(
    (item) => item.spreadsheetId !== spreadsheetId
  );
  try {
    localStorage.setItem(RECENT_SHEETS_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage errors
  }
  return updated;
}

export function buildDynamicSuggestions(columns: string[]): string[] {
  const lower = columns.map((c) => c.toLowerCase());

  const hasAmount = lower.some((c) =>
    ['amount', 'cost', 'price', 'total', 'spend', 'expense'].some((k) => c.includes(k))
  );
  const hasVendor = lower.some((c) =>
    ['vendor', 'merchant', 'payee', 'store'].some((k) => c.includes(k))
  );
  const hasHours = lower.some((c) =>
    ['hour', 'duration', 'time', 'billable'].some((k) => c.includes(k))
  );
  const hasContact = lower.some((c) =>
    ['contact', 'lead', 'client', 'company', 'email'].some((k) => c.includes(k))
  );
  const hasQuantity = lower.some((c) =>
    ['qty', 'quantity', 'sku', 'stock', 'inventory', 'item'].some((k) => c.includes(k))
  );

  if (hasAmount && hasVendor) {
    return [
      'Paid 48.50 at Blue Bottle Coffee for team pastries on Corporate Card today',
      'Log two expenses: 124.00 for AWS hosting under Infrastructure and 32.80 for Uber to airport under Travel',
      'Reimbursed 89.99 at Office Depot for printer toner yesterday, paid via debit',
    ];
  }

  if (hasHours) {
    return [
      'Logged 3.5 billable hours on Mobile Checkout API integration today',
      'Add two entries: 2 hours on Client Onboarding call (billable) and 1.25 hours on internal roadmap review (non-billable)',
      'Worked 4 hours yesterday on Q4 Financial Audit spreadsheet cleanup',
    ];
  }

  if (hasContact) {
    return [
      'New lead Priya Nair from Meridian Labs (priya@meridianlabs.co), Demo Scheduled, deal value 24000, follow up Tuesday',
      'Added contact David Park at Harbor Logistics, status Qualified, requested security questionnaire',
      'Log two prospects: Maya Lin (Solstice Health, 15000) and Owen Grant (Kestrel Systems, 9500)',
    ];
  }

  if (hasQuantity) {
    return [
      'Received 25 units of Thermal Label Rolls at Bay 3 checked in by Sam',
      'Dispatched 8 units of Field Sensor Kit v2 from Main Warehouse for Order #4082',
      'Restocked 60 boxes of Packing Tape at North Annex, noted damaged outer carton',
    ];
  }

  const previewCols = columns.slice(0, 4).join(', ');
  return [
    `Log a new entry for today covering ${previewCols}`,
    `Add two separate entries from my notes and match the existing formatting`,
    `What columns are in this sheet and how should I format an entry?`,
  ];
}

export function isNumericColumn(header: string, sampleValues: string[]): boolean {
  const lower = header.toLowerCase();
  if (
    ['amount', 'price', 'cost', 'total', 'qty', 'quantity', 'hours', 'value', 'balance', 'score', 'rate', 'count'].some(
      (kw) => lower.includes(kw)
    )
  ) {
    return true;
  }

  const nonEmpty = sampleValues.map((v) => v.trim()).filter(Boolean).slice(0, 8);
  if (nonEmpty.length === 0) return false;
  const numericMatches = nonEmpty.filter((v) =>
    /^-?[$€£¥]?\s*\d[\d,]*(\.\d+)?%?$/.test(v)
  );
  return numericMatches.length >= Math.ceil(nonEmpty.length * 0.7);
}
