import type { SheetRow, SheetTabInfo, SpreadsheetMeta } from '../types.ts';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export class SheetsApiError extends Error {
  status: number;
  authExpired: boolean;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
    this.authExpired = status === 401;
  }
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }

  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function quoteSheetName(tabName: string): string {
  return `'${tabName.replace(/'/g, "''")}'`;
}

async function parseGoogleError(res: Response): Promise<SheetsApiError> {
  let detail = '';
  try {
    const body = await res.json();
    detail = body?.error?.message || '';
  } catch {
    // ignore non-JSON error bodies
  }

  if (res.status === 401) {
    return new SheetsApiError(
      'Your Google Sheets session expired. Please sign in with Google again to continue.',
      401
    );
  }
  if (res.status === 403) {
    return new SheetsApiError(
      detail ||
        'Access denied to this spreadsheet. Verify that your signed-in Google account has edit permission.',
      403
    );
  }
  if (res.status === 404) {
    return new SheetsApiError(
      'Spreadsheet not found. Double-check the Google Sheets URL or ID.',
      404
    );
  }
  return new SheetsApiError(
    detail || `Google Sheets request failed (${res.status}).`,
    res.status
  );
}

export async function fetchSpreadsheetMetadata(
  spreadsheetId: string,
  accessToken: string
): Promise<SpreadsheetMeta> {
  const fields =
    'spreadsheetId,properties.title,spreadsheetUrl,sheets.properties(sheetId,title,index,gridProperties)';
  const res = await fetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}?fields=${encodeURIComponent(fields)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!res.ok) {
    throw await parseGoogleError(res);
  }

  const data = await res.json();
  const sheets: SheetTabInfo[] = (data.sheets ?? []).map(
    (sheet: {
      properties?: {
        sheetId?: number;
        title?: string;
        index?: number;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }) => ({
      sheetId: sheet.properties?.sheetId ?? 0,
      title: sheet.properties?.title ?? 'Sheet',
      index: sheet.properties?.index ?? 0,
      rowCount: sheet.properties?.gridProperties?.rowCount ?? 1000,
      columnCount: sheet.properties?.gridProperties?.columnCount ?? 26,
    })
  );

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title ?? 'Untitled Spreadsheet',
    spreadsheetUrl:
      data.spreadsheetUrl ??
      `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    sheets,
  };
}

export async function fetchSheetValues(
  spreadsheetId: string,
  tabName: string,
  accessToken: string
): Promise<{ headers: string[]; rows: SheetRow[] }> {
  const range = `${quoteSheetName(tabName)}!A1:ZZ500`;
  const res = await fetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!res.ok) {
    throw await parseGoogleError(res);
  }

  const data = await res.json();
  const rawValues: string[][] = Array.isArray(data.values) ? data.values : [];

  if (rawValues.length === 0) {
    return { headers: [], rows: [] };
  }

  const headerRow = rawValues[0].map((cell, idx) => {
    const clean = String(cell ?? '').trim();
    return clean || `Column ${idx + 1}`;
  });

  const colCount = headerRow.length;
  const rows: SheetRow[] = rawValues.slice(1).map((rawRow, idx) => {
    const padded = Array.from({ length: colCount }, (_, colIdx) =>
      String(rawRow[colIdx] ?? '')
    );
    return {
      rowNumber: idx + 2,
      values: padded,
    };
  });

  return { headers: headerRow, rows };
}

export async function createSpreadsheet(
  title: string,
  tabName: string,
  headers: string[],
  accessToken: string
): Promise<SpreadsheetMeta> {
  const createRes = await fetch(SHEETS_API_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title: title.trim() || 'Entry Log' },
      sheets: [
        {
          properties: {
            title: tabName.trim() || 'Entries',
            gridProperties: {
              frozenRowCount: headers.length > 0 ? 1 : 0,
            },
          },
        },
      ],
    }),
  });

  if (!createRes.ok) {
    throw await parseGoogleError(createRes);
  }

  const created = await createRes.json();
  const spreadsheetId: string = created.spreadsheetId;
  const actualTabName: string =
    created.sheets?.[0]?.properties?.title ?? (tabName.trim() || 'Entries');
  const firstSheetId: number = created.sheets?.[0]?.properties?.sheetId ?? 0;

  if (headers.length > 0) {
    await initializeSheetHeaders(spreadsheetId, actualTabName, headers, accessToken);

    // Apply bold header formatting for readability in Google Sheets
    await fetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: [
            {
              repeatCell: {
                range: {
                  sheetId: firstSheetId,
                  startRowIndex: 0,
                  endRowIndex: 1,
                  startColumnIndex: 0,
                  endColumnIndex: headers.length,
                },
                cell: {
                  userEnteredFormat: {
                    backgroundColor: { red: 0.94, green: 0.96, blue: 0.95 },
                    textFormat: { bold: true },
                  },
                },
                fields: 'userEnteredFormat(backgroundColor,textFormat)',
              },
            },
          ],
        }),
      }
    );
  }

  return fetchSpreadsheetMetadata(spreadsheetId, accessToken);
}

export async function initializeSheetHeaders(
  spreadsheetId: string,
  tabName: string,
  headers: string[],
  accessToken: string
): Promise<void> {
  const range = `${quoteSheetName(tabName)}!A1`;
  const res = await fetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range,
        majorDimension: 'ROWS',
        values: [headers],
      }),
    }
  );

  if (!res.ok) {
    throw await parseGoogleError(res);
  }
}

export async function appendSheetRows(
  spreadsheetId: string,
  tabName: string,
  rows: string[][],
  accessToken: string
): Promise<{ updatedRange: string; updatedRows: number }> {
  const range = `${quoteSheetName(tabName)}!A1`;
  const res = await fetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        majorDimension: 'ROWS',
        values: rows,
      }),
    }
  );

  if (!res.ok) {
    throw await parseGoogleError(res);
  }

  const data = await res.json();
  return {
    updatedRange: data.updates?.updatedRange ?? range,
    updatedRows: data.updates?.updatedRows ?? rows.length,
  };
}

export async function deleteSheetRow(
  spreadsheetId: string,
  sheetId: number,
  rowNumber: number,
  accessToken: string
): Promise<void> {
  const res = await fetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId,
                dimension: 'ROWS',
                startIndex: rowNumber - 1,
                endIndex: rowNumber,
              },
            },
          },
        ],
      }),
    }
  );

  if (!res.ok) {
    throw await parseGoogleError(res);
  }
}
