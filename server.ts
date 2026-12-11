import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please check the Settings > Secrets panel.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface IncomingStagedRecord {
  summary: string;
  fields: Array<{ column: string; value: string }>;
  note?: string;
}

interface ParseRequestBody {
  messages: IncomingMessage[];
  columns: string[];
  sheetTitle: string;
  tabName: string;
  recentRows?: string[][];
  stagedRecords?: IncomingStagedRecord[];
  todayIso?: string;
}

const agentResponseSchema = {
  type: Type.OBJECT,
  properties: {
    action: {
      type: Type.STRING,
      description:
        'Use "stage_records" when extracting or updating one or more spreadsheet rows ready for user review; "clarify" when essential details are too ambiguous to build a row; "answer_only" when answering a question about the sheet or formatting.',
    },
    reply: {
      type: Type.STRING,
      description:
        'Concise, helpful plain-English response explaining what was extracted, updated, or clarifying what is needed.',
    },
    records: {
      type: Type.ARRAY,
      description:
        'Structured spreadsheet records extracted from the user input. Empty array if action is not "stage_records".',
      items: {
        type: Type.OBJECT,
        properties: {
          summary: {
            type: Type.STRING,
            description:
              'Short one-line summary of this entry (e.g., "Blue Bottle Coffee — 48.50").',
          },
          fields: {
            type: Type.ARRAY,
            description:
              'Complete list of column-value pairs in the exact order of the target spreadsheet columns.',
            items: {
              type: Type.OBJECT,
              properties: {
                column: {
                  type: Type.STRING,
                  description: 'Exact target column header name.',
                },
                value: {
                  type: Type.STRING,
                  description:
                    'Formatted cell value for this column. Use an empty string "" if unknown and not inferable.',
                },
              },
              required: ['column', 'value'],
            },
          },
          note: {
            type: Type.STRING,
            description:
              'Optional short note about inferred defaults (e.g., "Defaulted Date to today").',
          },
        },
        required: ['summary', 'fields'],
      },
    },
    missingFields: {
      type: Type.ARRAY,
      description:
        'Names of target columns that were left blank or may need user verification before logging.',
      items: {
        type: Type.STRING,
      },
    },
  },
  required: ['action', 'reply', 'records', 'missingFields'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/agent/parse', async (req, res) => {
    try {
      const body = req.body as Partial<ParseRequestBody>;
      const messages = Array.isArray(body.messages) ? body.messages : [];
      const columns = Array.isArray(body.columns)
        ? body.columns.map((c) => String(c).trim()).filter(Boolean)
        : [];
      const sheetTitle = String(body.sheetTitle ?? 'Spreadsheet').slice(0, 200);
      const tabName = String(body.tabName ?? 'Sheet').slice(0, 120);
      const recentRows = Array.isArray(body.recentRows)
        ? body.recentRows.slice(-6)
        : [];
      const stagedRecords = Array.isArray(body.stagedRecords)
        ? body.stagedRecords.slice(0, 25)
        : [];
      const todayIso =
        typeof body.todayIso === 'string' && body.todayIso.trim()
          ? body.todayIso.trim().slice(0, 32)
          : new Date().toISOString().slice(0, 10);

      if (messages.length === 0) {
        return res
          .status(400)
          .json({ error: 'Please provide a message for the entry agent.' });
      }

      if (columns.length === 0) {
        return res.status(400).json({
          error:
            'The active sheet tab has no column headers yet. Add column headers in row 1 first so the agent knows how to structure your entry.',
        });
      }

      const ai = getGeminiClient();

      const sampleRowsText =
        recentRows.length > 0
          ? recentRows
              .map(
                (row, i) =>
                  `Row ${i + 1}: ${columns
                    .map((col, colIdx) => `${col}=${JSON.stringify(row[colIdx] ?? '')}`)
                    .join(', ')}`
              )
              .join('\n')
          : 'No existing data rows yet.';

      const stagedText =
        stagedRecords.length > 0
          ? JSON.stringify(stagedRecords, null, 2)
          : 'None currently staged.';

      const systemInstruction = `You are SheetRelay, an accurate spreadsheet entry record agent.
Your job is to read natural-language user input and transform it into clean, structured entry records ready to be reviewed by the user and appended to their Google Sheet.

Active Target Spreadsheet:
- Title: ${sheetTitle}
- Tab: ${tabName}
- Today's Local Date: ${todayIso}
- Columns (exact order): ${JSON.stringify(columns)}

Recent Existing Rows (match their formatting conventions for dates, numbers, categories, and casing):
${sampleRowsText}

Currently Staged Unlogged Records (if the user asks to edit, add to, or correct a previously staged entry, update these and return the complete revised array):
${stagedText}

Strict Rules:
1. For every record in "records", the "fields" array MUST include an item for EVERY column in ${JSON.stringify(columns)}, in that exact order, using the exact column names.
2. If the user describes multiple items, expenses, tasks, or entries in one message, return multiple objects in "records".
3. Default any Date/Timestamp column to "${todayIso}" when the user says "today" or omits the date on a clear new entry, and briefly mention that in the record's "note". Resolve relative dates like "yesterday" or "last Monday" accurately relative to "${todayIso}".
4. Keep numeric values clean and consistent with existing rows (e.g., plain numbers like "48.50" or "3.5" unless existing rows include currency symbols).
5. If a non-essential column (like Notes or Reference) is not mentioned, set its value to "" (empty string). List genuinely missing important fields in "missingFields".
6. Only use action "clarify" if the user's message is too vague to populate any meaningful fields at all. If most fields are clear, prefer action "stage_records" so the user can review/edit inline and log immediately.
7. Never invent fake emails, phone numbers, or IDs that were not provided by the user.
8. Keep "reply" concise (1–2 natural sentences, plain text, no markdown tables).`;

      const transcript = messages
        .slice(-12)
        .map((m) => `${m.role === 'user' ? 'User' : 'Agent'}: ${String(m.text).slice(0, 4000)}`)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: transcript,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: agentResponseSchema,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'The entry agent returned an empty response. Please try again.',
        });
      }

      const parsed = JSON.parse(rawText) as {
        action?: string;
        reply?: string;
        records?: Array<{
          summary?: string;
          fields?: Array<{ column?: string; value?: string }>;
          note?: string;
        }>;
        missingFields?: string[];
      };

      // Normalize records so fields always match exact column headers in exact order
      const normalizedRecords = Array.isArray(parsed.records)
        ? parsed.records.map((rec) => {
            const lookup = new Map<string, string>();
            for (const f of rec.fields ?? []) {
              if (f?.column) {
                lookup.set(String(f.column).trim().toLowerCase(), String(f.value ?? ''));
              }
            }
            const alignedFields = columns.map((col) => ({
              column: col,
              value: lookup.get(col.toLowerCase()) ?? '',
            }));
            return {
              summary:
                String(rec.summary ?? '').trim() ||
                alignedFields.find((f) => f.value)?.value ||
                'New Entry Record',
              fields: alignedFields,
              note: rec.note ? String(rec.note).trim() : undefined,
            };
          })
        : [];

      const action =
        parsed.action === 'stage_records' ||
        parsed.action === 'clarify' ||
        parsed.action === 'answer_only'
          ? parsed.action
          : normalizedRecords.length > 0
            ? 'stage_records'
            : 'answer_only';

      return res.json({
        action,
        reply:
          String(parsed.reply ?? '').trim() ||
          (normalizedRecords.length > 0
            ? `Prepared ${normalizedRecords.length} entry record(s) for review.`
            : 'Let me know what record you would like to log.'),
        records: normalizedRecords,
        missingFields: Array.isArray(parsed.missingFields)
          ? parsed.missingFields.map((f) => String(f))
          : [],
      });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
      const msg =
        errorObj?.message || 'Unable to process your entry right now. Please try again.';

      if (status === 400 || status === 403) {
        return res.status(status).json({
          error:
            'Gemini API key error. Please verify your API key in the Settings > Secrets panel.',
        });
      }
      if (status === 429) {
        return res.status(429).json({
          error:
            'Rate limit reached on the Gemini API. Wait a moment and try again, or check your API quota in Settings > Secrets.',
        });
      }

      console.error('Agent parse error:', err);
      return res.status(500).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*splat', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SheetRelay server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
