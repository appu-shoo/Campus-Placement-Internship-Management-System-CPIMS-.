import { Download, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiDownload, apiFetch } from '../api.ts';
import type {
  Company,
  Department,
  EnrichedInterview,
  EnrichedJob,
  EnrichedOffer,
  InterviewRound,
  JobType,
  SafeUser,
  Skill,
} from '../../shared/types.ts';
import { AnimatedNumber } from './AnimatedNumber.tsx';
import { CompanyPostingsChart } from './Charts.tsx';
import { formatCompensation, formatDate, formatDateTime, formatInr, statusTextColor } from './Formatters.ts';
import { PipelineLogistics } from './PipelineLogistics.tsx';

interface ApplicantRow {
  application_id: number;
  student_id: number;
  student_name: string;
  student_usn: string;
  department_code: string;
  cgpa: number | null;
  active_backlogs: number;
  skills: string[];
  student_email: string | null;
  student_phone: string | null;
  has_resume: boolean;
  job_id: number;
  job_title: string;
  job_type: JobType;
  compensation: number;
  status: string;
  rejection_reason: string | null;
  applied_at: string;
  offer_id: number | null;
  offer_status: string | null;
}

interface Props {
  user: SafeUser;
  activeSection: string;
}

export function CompanyPortal({ user, activeSection }: Props) {
  const [company, setCompany] = useState<Company | null>(null);
  const [jobs, setJobs] = useState<EnrichedJob[]>([]);
  const [apps, setApps] = useState<ApplicantRow[]>([]);
  const [interviews, setInterviews] = useState<EnrichedInterview[]>([]);
  const [offers, setOffers] = useState<EnrichedOffer[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [rounds, setRounds] = useState<InterviewRound[]>([]);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [showJobForm, setShowJobForm] = useState(false);
  const [rejectModal, setRejectModal] = useState<ApplicantRow | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [schedModal, setSchedModal] = useState<ApplicantRow | null>(null);
  const [offerModal, setOfferModal] = useState<ApplicantRow | null>(null);
  const [resultModal, setResultModal] = useState<EnrichedInterview | null>(null);

  // New job form
  const [jTitle, setJTitle] = useState('');
  const [jType, setJType] = useState<JobType>('Job');
  const [jDesc, setJDesc] = useState('');
  const [jLoc, setJLoc] = useState('Bengaluru');
  const [jComp, setJComp] = useState('650000');
  const [jDeadline, setJDeadline] = useState(() => new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
  const [jCgpa, setJCgpa] = useState('7.0');
  const [jBacklogs, setJBacklogs] = useState('0');
  const [jGradYear, setJGradYear] = useState('2027');
  const [jDeptIds, setJDeptIds] = useState<number[]>([1, 2]);
  const [jSkillIds, setJSkillIds] = useState<number[]>([1, 2]);

  // Schedule form
  const [sRound, setSRound] = useState(1);
  const [sTime, setSTime] = useState(() => new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 16));
  const [sMode, setSMode] = useState<'Online' | 'Offline'>('Online');
  const [sLink, setSLink] = useState('https://meet.example/interview');
  const [sVenue, setSVenue] = useState('Seminar Hall A');

  // Result form
  const [rVal, setRVal] = useState<'Pass' | 'Fail' | 'On Hold' | 'Absent'>('Pass');
  const [rFeedback, setRFeedback] = useState('');

  // Offer form
  const [oAmount, setOAmount] = useState('');
  const [oDeadline, setODeadline] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [oJoining, setOJoining] = useState(() => new Date(Date.now() + 120 * 86400000).toISOString().slice(0, 10));

  const isApproved = user.approval_status === 'Approved';

  async function loadAll() {
    try {
      const [lookups, prof, jobRes, appRes, intRes, offRes] = await Promise.all([
        apiFetch<{ departments: Department[]; skills: Skill[]; interviewRounds: InterviewRound[] }>('/api/lookups'),
        apiFetch<{ company: Company }>('/api/company/profile'),
        apiFetch<{ jobs: EnrichedJob[] }>('/api/jobs'),
        apiFetch<{ applications: ApplicantRow[] }>('/api/applications'),
        apiFetch<{ interviews: EnrichedInterview[] }>('/api/interviews'),
        apiFetch<{ offers: EnrichedOffer[] }>('/api/offers'),
      ]);
      setDepartments(lookups.departments);
      setSkills(lookups.skills);
      setRounds(lookups.interviewRounds);
      setCompany(prof.company);
      setJobs(jobRes.jobs);
      setApps(appRes.applications);
      setInterviews(intRes.interviews);
      setOffers(offRes.offers);
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Failed to load company workspace.' });
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function createJob(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await apiFetch('/api/jobs', {
        method: 'POST',
        body: JSON.stringify({
          title: jTitle,
          job_type: jType,
          description: jDesc,
          location: jLoc,
          compensation: Number(jComp),
          application_deadline: jDeadline,
          min_cgpa: Number(jCgpa),
          max_active_backlogs: Number(jBacklogs),
          graduation_year: Number(jGradYear),
          department_ids: jDeptIds,
          skill_ids: jSkillIds,
        }),
      });
      setShowJobForm(false);
      setJTitle('');
      setJDesc('');
      setMsg({ kind: 'ok', text: 'Posting created as Draft. Publish it when ready for students.' });
      loadAll();
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Create failed.' });
    }
  }

  async function setJobStatus(jobId: number, status: 'Open' | 'Closed') {
    setMsg(null);
    try {
      await apiFetch(`/api/jobs/${jobId}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setMsg({ kind: 'ok', text: `Posting updated to ${status}.` });
      loadAll();
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  }

  async function deleteJob(jobId: number) {
    setMsg(null);
    try {
      await apiFetch(`/api/jobs/${jobId}`, { method: 'DELETE' });
      setMsg({ kind: 'ok', text: 'Posting deleted.' });
      loadAll();
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  }

  async function updateAppStatus(appId: number, status: string, reason?: string) {
    setMsg(null);
    try {
      await apiFetch(`/api/applications/${appId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, rejection_reason: reason }),
      });
      setRejectModal(null);
      setRejectReason('');
      setMsg({ kind: 'ok', text: `Application moved to ${status}. History & notification triggers fired.` });
      loadAll();
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Status update failed.' });
    }
  }

  async function scheduleInterview(e: React.FormEvent) {
    e.preventDefault();
    if (!schedModal) return;
    setMsg(null);
    try {
      await apiFetch('/api/interviews', {
        method: 'POST',
        body: JSON.stringify({
          application_id: schedModal.application_id,
          round_id: Number(sRound),
          scheduled_at: sTime,
          mode: sMode,
          meeting_link: sMode === 'Online' ? sLink : null,
          venue: sMode === 'Offline' ? sVenue : null,
        }),
      });
      setSchedModal(null);
      setMsg({ kind: 'ok', text: 'Interview scheduled.' });
      loadAll();
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Scheduling failed.' });
    }
  }

  async function recordResult(e: React.FormEvent) {
    e.preventDefault();
    if (!resultModal) return;
    setMsg(null);
    try {
      await apiFetch(`/api/interviews/${resultModal.schedule_id}/result`, {
        method: 'POST',
        body: JSON.stringify({ result: rVal, feedback: rFeedback }),
      });
      setResultModal(null);
      setRFeedback('');
      setMsg({ kind: 'ok', text: 'Interview result recorded.' });
      loadAll();
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Result update failed.' });
    }
  }

  async function issueOffer(e: React.FormEvent) {
    e.preventDefault();
    if (!offerModal) return;
    setMsg(null);
    try {
      await apiFetch('/api/offers', {
        method: 'POST',
        body: JSON.stringify({
          application_id: offerModal.application_id,
          amount: Number(oAmount),
          offer_date: new Date().toISOString().slice(0, 10),
          response_deadline: oDeadline,
          joining_date: oJoining || null,
        }),
      });
      setOfferModal(null);
      setMsg({ kind: 'ok', text: 'Placement offer issued to candidate.' });
      loadAll();
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Offer creation failed.' });
    }
  }

  async function saveCompanyProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!company) return;
    setMsg(null);
    try {
      await apiFetch('/api/company/profile', {
        method: 'PUT',
        body: JSON.stringify({
          industry: company.industry,
          location: company.location,
          website: company.website,
          description: company.description,
        }),
      });
      setMsg({ kind: 'ok', text: 'Company profile updated.' });
      loadAll();
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  }

  return (
    <div className="space-y-6">
      {!isApproved && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <div className="font-semibold">Approval status: {user.approval_status}</div>
          <p className="mt-1 text-xs text-amber-800">
            Placement officer approval is required before you can create postings, shortlist candidates, schedule interviews, or issue offers. Sign in as <span className="font-mono">admin@demo.example</span> to approve this account.
          </p>
        </div>
      )}

      {msg && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
            msg.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <span>{msg.text}</span>
          <button onClick={() => setMsg(null)} className="ml-4 p-1 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      )}

      {activeSection === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Total Postings</div>
              <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900">
                <AnimatedNumber value={jobs.length} />
              </div>
              <div className="mt-1 text-xs text-slate-500">{jobs.filter((j) => j.status === 'Open').length} open</div>
            </div>
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Applicants</div>
              <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-blue-800">
                <AnimatedNumber value={apps.length} />
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {apps.filter((a) => a.status === 'Shortlisted' || a.status === 'Interview Scheduled').length} shortlisted
              </div>
            </div>
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Interviews</div>
              <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900">
                <AnimatedNumber value={interviews.length} />
              </div>
              <div className="mt-1 text-xs text-slate-500">{interviews.filter((i) => i.status === 'Scheduled').length} pending</div>
            </div>
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Offers Issued</div>
              <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-emerald-700">
                <AnimatedNumber value={offers.length} />
              </div>
              <div className="mt-1 text-xs text-slate-500">{offers.filter((o) => o.status === 'Accepted').length} accepted</div>
            </div>
          </div>

          <PipelineLogistics
            title="Recruiting Pipeline Funnel"
            subtitle="Live candidate flow across your company's open and closed postings"
            stages={[
              { label: 'Applied', count: apps.filter((a) => a.status === 'Applied').length, accent: 'text-blue-700', barColor: 'bg-blue-600' },
              { label: 'Under Review', count: apps.filter((a) => a.status === 'Under Review').length, accent: 'text-sky-700', barColor: 'bg-sky-500' },
              { label: 'Shortlisted', count: apps.filter((a) => a.status === 'Shortlisted').length, accent: 'text-amber-700', barColor: 'bg-amber-500' },
              { label: 'Interviewing', count: apps.filter((a) => a.status === 'Interview Scheduled').length, accent: 'text-blue-900', barColor: 'bg-blue-900' },
              { label: 'Selected', count: apps.filter((a) => a.status === 'Selected').length, accent: 'text-emerald-700', barColor: 'bg-emerald-600' },
              { label: 'Accepted', count: offers.filter((o) => o.status === 'Accepted').length, accent: 'text-emerald-800', barColor: 'bg-emerald-700', description: 'Offers joined' },
            ]}
          />

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Applicants by Posting</h3>
            {jobs.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">Create a posting to visualize candidate interest.</div>
            ) : (
              <CompanyPostingsChart jobs={jobs} />
            )}
          </div>
        </div>
      )}

      {activeSection === 'jobs' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Your Job &amp; Internship Postings</h2>
            <button
              disabled={!isApproved}
              onClick={() => setShowJobForm(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-800 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-900 disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New posting
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Compensation</th>
                  <th className="px-5 py-3">Applicants</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobs.map((j) => (
                  <tr key={j.job_id}>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900">{j.title}</div>
                      <div className="text-xs text-slate-500">
                        {j.job_type} · Deadline {formatDate(j.application_deadline)} · CGPA ≥ {j.criteria?.min_cgpa}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs tabular-nums">
                      {formatCompensation(j.compensation, j.job_type)}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs tabular-nums">{j.application_count}</td>
                    <td className={`px-5 py-3.5 text-xs ${statusTextColor(j.status)}`}>{j.status}</td>
                    <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                      {isApproved && j.status === 'Draft' && (
                        <button onClick={() => setJobStatus(j.job_id, 'Open')} className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer">
                          Publish
                        </button>
                      )}
                      {isApproved && j.status === 'Open' && (
                        <button onClick={() => setJobStatus(j.job_id, 'Closed')} className="text-xs font-medium text-amber-700 hover:underline cursor-pointer">
                          Close
                        </button>
                      )}
                      {isApproved && j.application_count === 0 && (
                        <button onClick={() => deleteJob(j.job_id)} className="text-xs font-medium text-red-700 hover:underline cursor-pointer">
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {jobs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-sm text-slate-500">No postings yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSection === 'applicants' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Candidate Pipeline</h2>
            <p className="text-xs text-slate-500">Contact info and resumes of withdrawn applications are hidden automatically.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Candidate</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">CGPA</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {apps.map((a) => (
                  <tr key={a.application_id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900">{a.student_name}</div>
                      <div className="text-xs text-slate-500">
                        <span className="font-mono">{a.student_usn}</span> · {a.department_code}
                        {a.student_email ? ` · ${a.student_email}` : ' · (Withdrawn — contact hidden)'}
                      </div>
                      {a.has_resume && (
                        <button
                          onClick={() => apiDownload(`/api/resumes/${a.student_id}`, `${a.student_usn}_resume.pdf`)}
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:underline cursor-pointer"
                        >
                          <Download className="w-3 h-3" /> Resume
                        </button>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700">{a.job_title}</td>
                    <td className="px-5 py-3.5 font-mono text-xs tabular-nums">
                      {a.cgpa?.toFixed(2) ?? '—'} ({a.active_backlogs} bl)
                    </td>
                    <td className="px-5 py-3.5">
                      <div className={`text-xs ${statusTextColor(a.status)}`}>{a.status}</div>
                      {a.offer_status && <div className="text-[11px] text-slate-500">Offer: {a.offer_status}</div>}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                      {isApproved && a.status === 'Applied' && (
                        <button onClick={() => updateAppStatus(a.application_id, 'Under Review')} className="text-xs font-medium text-blue-700 hover:underline cursor-pointer">
                          Review
                        </button>
                      )}
                      {isApproved && (a.status === 'Applied' || a.status === 'Under Review') && (
                        <button onClick={() => updateAppStatus(a.application_id, 'Shortlisted')} className="text-xs font-medium text-amber-700 hover:underline cursor-pointer">
                          Shortlist
                        </button>
                      )}
                      {isApproved && (a.status === 'Shortlisted' || a.status === 'Interview Scheduled') && (
                        <>
                          <button
                            onClick={() => { setSchedModal(a); setSRound(rounds[0]?.round_id ?? 1); }}
                            className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                          >
                            Schedule
                          </button>
                          <button onClick={() => updateAppStatus(a.application_id, 'Selected')} className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer">
                            Select
                          </button>
                        </>
                      )}
                      {isApproved && a.status === 'Selected' && !a.offer_id && (
                        <button
                          onClick={() => { setOfferModal(a); setOAmount(String(a.compensation)); }}
                          className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
                        >
                          Issue offer
                        </button>
                      )}
                      {isApproved && a.status !== 'Rejected' && a.status !== 'Withdrawn' && (
                        <button onClick={() => setRejectModal(a)} className="text-xs font-medium text-red-700 hover:underline cursor-pointer">
                          Reject
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSection === 'interviews' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Interviews &amp; Results</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Candidate</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Round</th>
                  <th className="px-5 py-3">Scheduled</th>
                  <th className="px-5 py-3">Status / Result</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {interviews.map((i) => (
                  <tr key={i.schedule_id}>
                    <td className="px-5 py-3.5 text-sm font-medium text-slate-900">{i.student_name}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">{i.job_title}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-700">{i.round_name}</td>
                    <td className="px-5 py-3.5 font-mono text-xs tabular-nums">{formatDateTime(i.scheduled_at)}</td>
                    <td className="px-5 py-3.5 text-xs">
                      <span className={statusTextColor(i.status)}>{i.status}</span>
                      {i.result && <span className={`ml-2 ${statusTextColor(i.result.result)}`}>({i.result.result})</span>}
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2">
                      {isApproved && i.status !== 'Cancelled' && (
                        <button
                          onClick={() => { setResultModal(i); setRVal(i.result?.result ?? 'Pass'); setRFeedback(i.result?.feedback ?? ''); }}
                          className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                        >
                          Record result
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSection === 'offers' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Issued Placement Offers</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Candidate</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Response By</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {offers.map((o) => (
                  <tr key={o.offer_id}>
                    <td className="px-5 py-3.5 font-medium text-slate-900">{o.student_name} <span className="font-mono text-xs text-slate-500">({o.student_usn})</span></td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">{o.job_title} ({o.job_type})</td>
                    <td className="px-5 py-3.5 font-mono text-xs tabular-nums">{formatInr(o.amount)}</td>
                    <td className="px-5 py-3.5 font-mono text-xs tabular-nums">{formatDate(o.response_deadline)}</td>
                    <td className={`px-5 py-3.5 text-xs ${statusTextColor(o.status)}`}>{o.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSection === 'profile' && company && (
        <form onSubmit={saveCompanyProfile} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 max-w-2xl">
          <h2 className="text-base font-semibold text-slate-900">Company Profile</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Company name</label>
              <input disabled value={company.name} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Industry</label>
              <input value={company.industry} onChange={(e) => setCompany({ ...company, industry: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
              <input value={company.location ?? ''} onChange={(e) => setCompany({ ...company, location: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Website</label>
              <input value={company.website ?? ''} onChange={(e) => setCompany({ ...company, website: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea rows={3} value={company.description ?? ''} onChange={(e) => setCompany({ ...company, description: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="rounded-lg bg-blue-800 px-4 py-2 text-xs font-medium text-white hover:bg-blue-900 cursor-pointer">
            Save company profile
          </button>
        </form>
      )}

      {/* MODALS */}
      {showJobForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form onSubmit={createJob} className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">Create Job or Internship Posting</h3>
              <button type="button" onClick={() => setShowJobForm(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                  <input required value={jTitle} onChange={(e) => setJTitle(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                  <select value={jType} onChange={(e) => setJType(e.target.value as JobType)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                    <option value="Job">Job (Annual CTC)</option>
                    <option value="Internship">Internship (Monthly Stipend)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Compensation (INR)</label>
                  <input type="number" min={0} required value={jComp} onChange={(e) => setJComp(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Deadline</label>
                  <input type="date" required value={jDeadline} onChange={(e) => setJDeadline(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Min CGPA</label>
                  <input type="number" step="0.1" min={0} max={10} required value={jCgpa} onChange={(e) => setJCgpa(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Max active backlogs</label>
                  <input type="number" min={0} required value={jBacklogs} onChange={(e) => setJBacklogs(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Graduation year</label>
                  <input type="number" required value={jGradYear} onChange={(e) => setJGradYear(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
                  <input value={jLoc} onChange={(e) => setJLoc(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <textarea rows={2} required value={jDesc} onChange={(e) => setJDesc(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Eligible departments</label>
                <div className="flex flex-wrap gap-2">
                  {departments.map((d) => {
                    const active = jDeptIds.includes(d.department_id);
                    return (
                      <button
                        type="button"
                        key={d.department_id}
                        onClick={() => setJDeptIds((p) => p.includes(d.department_id) ? p.filter((x) => x !== d.department_id) : [...p, d.department_id])}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${active ? 'border-blue-700 bg-blue-700 text-white' : 'border-slate-300 text-slate-700'}`}
                      >
                        {d.code}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Required skills</label>
                <div className="flex flex-wrap gap-1.5">
                  {skills.map((k) => {
                    const active = jSkillIds.includes(k.skill_id);
                    return (
                      <button
                        type="button"
                        key={k.skill_id}
                        onClick={() => setJSkillIds((p) => p.includes(k.skill_id) ? p.filter((x) => x !== k.skill_id) : [...p, k.skill_id])}
                        className={`rounded-md border px-2.5 py-1 text-xs cursor-pointer ${active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 text-slate-700'}`}
                      >
                        {k.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 px-6 py-4 bg-slate-50 border-t border-slate-200">
              <button type="button" onClick={() => setShowJobForm(false)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium cursor-pointer">Cancel</button>
              <button type="submit" className="rounded-lg bg-blue-800 px-4 py-2 text-xs font-medium text-white cursor-pointer">Save as draft</button>
            </div>
          </form>
        </div>
      )}

      {rejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Reject {rejectModal.student_name}</h3>
            <p className="text-xs text-slate-500">CHECK constraint chk_applications_reason requires a non-empty reason.</p>
            <textarea rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Enter rejection reason..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setRejectModal(null)} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs cursor-pointer">Cancel</button>
              <button onClick={() => updateAppStatus(rejectModal.application_id, 'Rejected', rejectReason)} className="rounded-lg bg-red-700 px-3.5 py-2 text-xs font-medium text-white cursor-pointer">Confirm reject</button>
            </div>
          </div>
        </div>
      )}

      {schedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form onSubmit={scheduleInterview} className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Schedule Interview · {schedModal.student_name}</h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Round</label>
              <select value={sRound} onChange={(e) => setSRound(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                {rounds.map((r) => <option key={r.round_id} value={r.round_id}>{r.sequence_no}. {r.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date &amp; time (future)</label>
              <input type="datetime-local" required value={sTime} onChange={(e) => setSTime(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mode</label>
              <select value={sMode} onChange={(e) => setSMode(e.target.value as 'Online' | 'Offline')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                <option value="Online">Online</option>
                <option value="Offline">Offline</option>
              </select>
            </div>
            {sMode === 'Online' ? (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Meeting link</label>
                <input type="url" required value={sLink} onChange={(e) => setSLink(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Venue</label>
                <input required value={sVenue} onChange={(e) => setSVenue(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSchedModal(null)} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs cursor-pointer">Cancel</button>
              <button type="submit" className="rounded-lg bg-blue-800 px-3.5 py-2 text-xs font-medium text-white cursor-pointer">Schedule</button>
            </div>
          </form>
        </div>
      )}

      {resultModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form onSubmit={recordResult} className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Record Result · {resultModal.round_name}</h3>
            <select value={rVal} onChange={(e) => setRVal(e.target.value as 'Pass' | 'Fail' | 'On Hold' | 'Absent')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
              <option value="Pass">Pass</option>
              <option value="Fail">Fail</option>
              <option value="On Hold">On Hold</option>
              <option value="Absent">Absent</option>
            </select>
            <textarea rows={3} value={rFeedback} onChange={(e) => setRFeedback(e.target.value)} placeholder="Internal feedback (hidden from students)..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setResultModal(null)} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs cursor-pointer">Cancel</button>
              <button type="submit" className="rounded-lg bg-blue-800 px-3.5 py-2 text-xs font-medium text-white cursor-pointer">Save result</button>
            </div>
          </form>
        </div>
      )}

      {offerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form onSubmit={issueOffer} className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Issue Offer · {offerModal.student_name}</h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Amount (INR {offerModal.job_type === 'Job' ? 'Annual CTC' : 'Monthly Stipend'})</label>
              <input type="number" min={1} required value={oAmount} onChange={(e) => setOAmount(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Response deadline</label>
              <input type="date" required value={oDeadline} onChange={(e) => setODeadline(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Joining date (optional)</label>
              <input type="date" value={oJoining} onChange={(e) => setOJoining(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOfferModal(null)} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs cursor-pointer">Cancel</button>
              <button type="submit" className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white cursor-pointer">Issue offer</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
