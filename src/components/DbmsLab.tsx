import { Download, Play, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiFetch } from '../api.ts';
import type { EligibilityResult, FileAuditFinding, SqlScriptArtifact, SqlTraceItem } from '../../shared/types.ts';
import { downloadTextFile, formatDateTime, statusTextColor } from './Formatters.ts';

interface OverviewResponse {
  tables: Array<{ table: string; count: number; group: string }>;
  sqlTrace: SqlTraceItem[];
  audit: FileAuditFinding[];
  scripts: SqlScriptArtifact[];
  views: string[];
  indexes: Array<{ name: string; table: string; columns: string }>;
}

interface Props {
  onResetLogout: () => void;
}

export function DbmsLab({ onResetLogout }: Props) {
  const [tab, setTab] = useState<'audit' | 'schema' | 'views' | 'triggers' | 'transactions' | 'scripts'>('audit');
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [selectedView, setSelectedView] = useState('vw_department_placement');
  const [viewRows, setViewRows] = useState<Array<Record<string, unknown>>>([]);
  const [procStudent, setProcStudent] = useState('2');
  const [procJob, setProcJob] = useState('1');
  const [procResult, setProcResult] = useState<{ sql: string; result: EligibilityResult } | null>(null);
  const [triggerOut, setTriggerOut] = useState<{ sql: string; errorCode: string; message: string } | null>(null);
  const [txSteps, setTxSteps] = useState<Array<{ step: number; sql: string; result: string }>>([]);
  const [activeScript, setActiveScript] = useState<SqlScriptArtifact | null>(null);
  const [notice, setNotice] = useState('');

  async function loadOverview() {
    const data = await apiFetch<OverviewResponse>('/api/dbms/overview');
    setOverview(data);
    if (!activeScript && data.scripts.length) setActiveScript(data.scripts[0]);
  }

  useEffect(() => {
    loadOverview();
  }, []);

  async function executeView(name: string) {
    setSelectedView(name);
    const data = await apiFetch<{ rows: Array<Record<string, unknown>> }>(`/api/dbms/view/${name}`);
    setViewRows(data.rows);
    loadOverview();
  }

  async function runProc() {
    const data = await apiFetch<{ sql: string; result: EligibilityResult }>('/api/dbms/procedure/check-eligibility', {
      method: 'POST',
      body: JSON.stringify({ student_id: Number(procStudent), job_id: Number(procJob) }),
    });
    setProcResult(data);
    loadOverview();
  }

  async function runTriggerTest(scenario: string) {
    const data = await apiFetch<{ sql: string; errorCode: string; message: string }>('/api/dbms/trigger-test', {
      method: 'POST',
      body: JSON.stringify({ scenario }),
    });
    setTriggerOut(data);
    loadOverview();
  }

  async function runTxDemo(mode: 'rollback' | 'commit') {
    const data = await apiFetch<{ steps: Array<{ step: number; sql: string; result: string }> }>('/api/dbms/transaction-demo', {
      method: 'POST',
      body: JSON.stringify({ mode }),
    });
    setTxSteps(data.steps);
    loadOverview();
  }

  async function handleReset() {
    await apiFetch('/api/dbms/reset-demo', { method: 'POST' });
    setNotice('Database restored to exact 04_sample_data.sql seed state.');
    onResetLogout();
  }

  if (!overview) {
    return <div className="text-sm text-slate-500">Loading DBMS Lab &amp; Project Audit...</div>;
  }

  const viewCols = viewRows.length > 0 ? Object.keys(viewRows[0]) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">DBMS Lab &amp; Project Audit</h2>
          <p className="text-xs text-slate-500">
            Audit of your 13 uploaded files, live 19-table schema counts, Phase 7 views/procedures/triggers, and downloadable MySQL 8.0 scripts.
          </p>
        </div>
        <button
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset demo data
        </button>
      </div>

      {notice && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-900">{notice}</div>}

      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        {(
          [
            ['audit', 'Project Audit (13 Files)'],
            ['schema', 'Schema & Indexes (19)'],
            ['views', 'Views Runner (5)'],
            ['triggers', 'Procedures & Triggers'],
            ['transactions', 'Transactions & ACID'],
            ['scripts', 'Download SQL Scripts'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
              tab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">Honest Review of Uploaded Files</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">File / Artifact</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Finding</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.audit.map((f) => (
                  <tr key={f.file}>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-900 whitespace-nowrap">{f.file}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">{f.category}</td>
                    <td className={`px-5 py-3.5 text-xs whitespace-nowrap ${statusTextColor(f.status)}`}>{f.status}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-700 leading-relaxed">{f.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'schema' && (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">Live Table Row Counts (19 Normalized Tables)</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 font-medium text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-2.5">Table</th>
                    <th className="px-5 py-2.5">Normalization / Role</th>
                    <th className="px-5 py-2.5 text-right">Rows</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {overview.tables.map((t) => (
                    <tr key={t.table}>
                      <td className="px-5 py-2 font-mono text-slate-900">{t.table}</td>
                      <td className="px-5 py-2 text-slate-600">{t.group}</td>
                      <td className="px-5 py-2 text-right font-mono tabular-nums font-medium">{t.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900">Indexes (10_indexes.sql)</h3>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {overview.indexes.map((ix) => (
                  <div key={ix.name} className="px-5 py-3">
                    <div className="font-mono font-medium text-slate-900">{ix.name}</div>
                    <div className="text-slate-500">ON {ix.table}({ix.columns})</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900">Recent Database Execution Log</h3>
              </div>
              <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto text-xs">
                {overview.sqlTrace.slice(0, 10).map((tr) => (
                  <div key={tr.id} className="px-5 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-slate-900 truncate">{tr.objectName}</span>
                      <span className={statusTextColor(tr.status)}>{tr.status}</span>
                    </div>
                    <div className="text-slate-500 mt-0.5">{tr.detail}</div>
                    <div className="font-mono text-[10px] text-slate-400">{formatDateTime(tr.timestamp)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'views' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {overview.views.map((v) => (
              <button
                key={v}
                onClick={() => executeView(v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 font-mono text-xs cursor-pointer ${
                  selectedView === v && viewRows.length > 0
                    ? 'border-blue-800 bg-blue-800 text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                <Play className="w-3 h-3" /> {v}
              </button>
            ))}
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 font-mono text-xs text-slate-700">
              SELECT * FROM {selectedView};
            </div>
            {viewRows.length === 0 ? (
              <div className="p-8 text-sm text-slate-500">Click any view above to execute it against live data.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 font-mono text-slate-600 border-b border-slate-200">
                    <tr>
                      {viewCols.map((c) => <th key={c} className="px-4 py-2.5 whitespace-nowrap">{c}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {viewRows.slice(0, 30).map((row, idx) => (
                      <tr key={idx}>
                        {viewCols.map((c) => (
                          <td key={c} className="px-4 py-2 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                            {row[c] == null ? 'NULL' : String(row[c])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'triggers' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Stored Procedure: sp_check_eligibility</h3>
            <p className="text-xs text-slate-500">Test any student against any posting (try Student 2 vs Job 1 from PHASE5_APPLICATIONS.md).</p>
            <div className="flex items-end gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Student ID (1–30)</label>
                <input type="number" min={1} value={procStudent} onChange={(e) => setProcStudent(e.target.value)} className="w-28 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm" />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Job ID (1–15)</label>
                <input type="number" min={1} value={procJob} onChange={(e) => setProcJob(e.target.value)} className="w-28 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm" />
              </div>
              <button onClick={runProc} className="rounded-lg bg-blue-800 px-4 py-2 text-xs font-medium text-white cursor-pointer">
                CALL procedure
              </button>
            </div>
            {procResult && (
              <div className="space-y-2 pt-2">
                <div className="rounded bg-slate-900 text-slate-100 px-3 py-2 font-mono text-xs">{procResult.sql}</div>
                <div className={`text-xs font-semibold ${procResult.result.eligible ? 'text-emerald-700' : 'text-red-700'}`}>
                  Result: {procResult.result.eligible ? 'ELIGIBLE (1)' : 'NOT ELIGIBLE (0)'}
                </div>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg text-xs">
                  {procResult.result.checks.map((c) => (
                    <div key={c.rule} className="px-3 py-2 flex justify-between gap-2">
                      <span className="text-slate-700">{c.rule} ({c.actual} vs {c.expected})</span>
                      <span className={c.passed ? 'text-emerald-700 font-medium' : 'text-red-700 font-medium'}>
                        {c.passed ? 'Pass' : 'Fail'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Trigger &amp; CHECK Constraint Tests</h3>
            <p className="text-xs text-slate-500">Demonstrate invalid Workbench updates being refused by MySQL triggers/constraints.</p>
            <div className="grid gap-2">
              <button onClick={() => runTriggerTest('rejected_to_shortlisted')} className="text-left rounded-lg border border-slate-300 px-3.5 py-2.5 text-xs font-medium hover:bg-slate-50 cursor-pointer">
                1. Change Rejected → Shortlisted (trg_app_before_update_transition)
              </button>
              <button onClick={() => runTriggerTest('reject_without_reason')} className="text-left rounded-lg border border-slate-300 px-3.5 py-2.5 text-xs font-medium hover:bg-slate-50 cursor-pointer">
                2. Reject with NULL reason (chk_applications_reason)
              </button>
              <button onClick={() => runTriggerTest('offer_for_non_selected')} className="text-left rounded-lg border border-slate-300 px-3.5 py-2.5 text-xs font-medium hover:bg-slate-50 cursor-pointer">
                3. Issue offer to non-Selected app (trg_offer_before_insert_selected)
              </button>
              <button onClick={() => runTriggerTest('second_accepted_offer')} className="text-left rounded-lg border border-slate-300 px-3.5 py-2.5 text-xs font-medium hover:bg-slate-50 cursor-pointer">
                4. Accept a second offer (trg_offer_before_update_single_accept)
              </button>
            </div>
            {triggerOut && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 space-y-2">
                <div className="font-mono text-[11px] text-slate-800 bg-white border border-red-100 rounded p-2 break-all">{triggerOut.sql}</div>
                <div className="text-xs font-semibold text-red-800">{triggerOut.errorCode}</div>
                <div className="text-xs text-red-700">{triggerOut.message}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'transactions' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">ACID Transaction &amp; SAVEPOINT Walkthrough</h3>
              <p className="text-xs text-slate-500">Demonstrates START TRANSACTION, SAVEPOINT, partial ROLLBACK TO SAVEPOINT, and final COMMIT or ROLLBACK.</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => runTxDemo('rollback')} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium cursor-pointer">Run with ROLLBACK</button>
              <button onClick={() => runTxDemo('commit')} className="rounded-lg bg-blue-800 px-3.5 py-2 text-xs font-medium text-white cursor-pointer">Simulate COMMIT</button>
            </div>
          </div>
          {txSteps.length > 0 && (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {txSteps.map((s) => (
                <div key={s.step} className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="font-mono text-slate-900"><span className="text-slate-400 mr-2">{s.step}.</span>{s.sql}</div>
                  <div className="text-slate-600">{s.result}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'scripts' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden h-fit">
            {overview.scripts.map((s) => (
              <button
                key={s.filename}
                onClick={() => setActiveScript(s)}
                className={`w-full text-left px-4 py-3 cursor-pointer ${
                  activeScript?.filename === s.filename ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div className="font-mono text-xs font-semibold text-slate-900">{s.filename}</div>
                <div className="text-xs text-slate-500 mt-0.5">{s.title}</div>
              </button>
            ))}
          </div>
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
            {activeScript && (
              <>
                <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
                  <div>
                    <div className="font-mono text-sm font-semibold text-slate-900">{activeScript.filename}</div>
                    <div className="text-xs text-slate-500">{activeScript.description}</div>
                  </div>
                  <button
                    onClick={() => downloadTextFile(activeScript.filename, activeScript.content)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-800 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-900 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Download .sql
                  </button>
                </div>
                <pre className="p-5 bg-slate-950 text-slate-100 font-mono text-xs overflow-x-auto max-h-[520px] leading-relaxed">
                  {activeScript.content}
                </pre>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
