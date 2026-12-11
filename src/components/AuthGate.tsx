import { ArrowRight, CheckCircle2, Table2 } from 'lucide-react';
import { GoogleSignInButton } from './GoogleSignInButton.tsx';

interface AuthGateProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  error: string | null;
  returningEmail?: string | null;
}

export function AuthGate({
  onSignIn,
  isSigningIn,
  error,
  returningEmail,
}: AuthGateProps) {
  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col">
      <header className="h-14 border-b border-slate-200 bg-white px-6 lg:px-10 flex items-center justify-between gap-8">
        <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          SheetRelay
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm text-slate-600">
          <span className="whitespace-nowrap shrink-0">Natural Language Entry</span>
          <span className="whitespace-nowrap shrink-0">Schema Mapping</span>
          <span className="whitespace-nowrap shrink-0">Verified Append</span>
        </nav>
        <div className="shrink-0">
          <button
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn}
            className="px-4 py-2 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            {isSigningIn ? 'Connecting...' : 'Connect Google Sheets'}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 lg:px-10 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
        <section className="lg:col-span-6 flex flex-col justify-center">
          <p className="text-xs font-medium text-emerald-800 mb-3">
            Google Sheets Entry Agent
          </p>
          <h1
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight mb-4"
            style={{ textWrap: 'balance' }}
          >
            Turn plain-language notes into verified spreadsheet rows.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed mb-8 max-w-xl">
            Connect any Google Sheet or spin up a structured ledger in seconds.
            Describe an entry in natural language, edit extracted cells inline,
            and confirm every write before it appends to your spreadsheet.
          </p>

          <div className="space-y-4 mb-9 border-t border-slate-200 pt-6">
            <div className="flex items-start gap-3">
              <span className="font-mono text-xs text-slate-400 pt-0.5 tabular-nums">
                01.
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Reads your live column headers
                </h2>
                <p className="text-sm text-slate-600">
                  Matches date, currency, and category conventions from your active sheet tab.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="font-mono text-xs text-slate-400 pt-0.5 tabular-nums">
                02.
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Extracts single or batch entries
                </h2>
                <p className="text-sm text-slate-600">
                  Paste receipts, quick updates, or multi-item lists and refine them in conversation.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="font-mono text-xs text-slate-400 pt-0.5 tabular-nums">
                03.
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Explicit review before every write
                </h2>
                <p className="text-sm text-slate-600">
                  Nothing touches your spreadsheet until you verify the exact row preview and confirm.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-start gap-3">
            {returningEmail && (
              <p className="text-xs text-slate-600">
                Reconnect as <span className="font-medium text-slate-900">{returningEmail}</span> to resume live Google Sheets access.
              </p>
            )}
            <GoogleSignInButton
              onClick={onSignIn}
              disabled={isSigningIn}
              label={isSigningIn ? 'Signing in...' : 'Sign in with Google'}
            />
            {error && (
              <p
                role="alert"
                className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2 max-w-lg"
              >
                {error}
              </p>
            )}
            <p className="text-xs text-slate-500">
              Requests access to Google Sheets only. Access tokens stay in browser memory for your active session.
            </p>
          </div>
        </section>

        <section className="lg:col-span-6 flex flex-col justify-center">
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between text-xs text-slate-500">
              <div className="flex items-center gap-2 text-slate-700 font-medium">
                <Table2 className="w-4 h-4 text-emerald-700" />
                <span>Workflow Preview</span>
              </div>
              <span>Expense Ledger / Expenses</span>
            </div>

            <div className="p-6 space-y-6">
              <div>
                <p className="text-xs font-medium text-slate-500 mb-2">
                  User input
                </p>
                <div className="bg-slate-50 border border-slate-200 rounded-md px-4 py-3 text-sm text-slate-800 leading-relaxed">
                  &ldquo;Paid $48.50 at Blue Bottle Coffee for client pastries on
                  Corporate Visa today, and $124.00 for AWS hosting under
                  Infrastructure.&rdquo;
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500">
                <ArrowRight className="w-3.5 h-3.5 text-emerald-700" />
                <span>Agent maps fields to live column headers</span>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2 px-3 font-medium">Date</th>
                      <th className="py-2 px-3 font-medium">Vendor</th>
                      <th className="py-2 px-3 font-medium">Category</th>
                      <th className="py-2 px-3 font-medium text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono tabular-nums text-slate-800">
                    <tr>
                      <td className="py-2.5 px-3">2026-12-11</td>
                      <td className="py-2.5 px-3 font-sans">Blue Bottle Coffee</td>
                      <td className="py-2.5 px-3 font-sans">Client Meals</td>
                      <td className="py-2.5 px-3 text-right">48.50</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3">2026-12-11</td>
                      <td className="py-2.5 px-3 font-sans">AWS</td>
                      <td className="py-2.5 px-3 font-sans">Infrastructure</td>
                      <td className="py-2.5 px-3 text-right">124.00</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-600">
                <span className="flex items-center gap-1.5 text-emerald-800 font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  Ready for confirmation before appending
                </span>
                <span className="font-mono tabular-nums text-slate-400">
                  2 rows staged
                </span>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
