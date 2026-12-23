import { ArrowRight, Building2, Check, GraduationCap, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiFetch, setAuthToken } from '../api.ts';
import type { Department, SafeUser } from '../../shared/types.ts';
import { AnimatedNumber } from './AnimatedNumber.tsx';
import { BrandLogo } from './BrandLogo.tsx';

interface PublicSummary {
  totalStudents: number;
  approvedCompanies: number;
  openJobs: number;
  openInternships: number;
  placementPercentage: number;
  departments: Department[];
}

interface Props {
  onAuthenticated: (user: SafeUser) => void;
}

const DEMO_ACCOUNTS = [
  { label: 'Placement Officer', role: 'Admin', email: 'admin@demo.example', note: 'Full analytics, approvals, DBMS lab' },
  { label: 'Aarav Demo01', role: 'Student', email: 'student01@demo.example', note: 'CSE · Eligible for active roles' },
  { label: 'Diya Demo02', role: 'Student', email: 'student02@demo.example', note: 'ISE · Shows ineligibility reasons' },
  { label: 'Demo Nimbus Tech', role: 'Company', email: 'company01@demo.example', note: 'Approved recruiter workspace' },
  { label: 'Demo Newleaf Startup', role: 'Pending', email: 'company10@demo.example', note: 'Blocked until admin approves' },
];

export function AuthScreen({ onAuthenticated }: Props) {
  const [mode, setMode] = useState<'login' | 'student' | 'company'>('login');
  const [summary, setSummary] = useState<PublicSummary | null>(null);
  const [email, setEmail] = useState('admin@demo.example');
  const [password, setPassword] = useState('Demo@123');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Student registration fields
  const [sName, setSName] = useState('');
  const [sUsn, setSUsn] = useState('');
  const [sDept, setSDept] = useState(1);
  const [sGradYear, setSGradYear] = useState(2027);
  const [sCgpa, setSCgpa] = useState('7.8');
  const [sBacklogs, setSBacklogs] = useState('0');
  const [sPhone, setSPhone] = useState('');

  // Company registration fields
  const [cName, setCName] = useState('');
  const [cIndustry, setCIndustry] = useState('Software');
  const [cLocation, setCLocation] = useState('Bengaluru');
  const [cWebsite, setCWebsite] = useState('');
  const [cDesc, setCDesc] = useState('');

  useEffect(() => {
    apiFetch<PublicSummary>('/api/public/summary')
      .then((d) => {
        setSummary(d);
        if (d.departments.length) setSDept(d.departments[0].department_id);
      })
      .catch(() => {});
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await apiFetch<{ token: string; user: SafeUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(data.token);
      onAuthenticated(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRegisterStudent(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await apiFetch<{ token: string; user: SafeUser }>('/api/auth/register-student', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          full_name: sName,
          usn: sUsn,
          department_id: Number(sDept),
          graduation_year: Number(sGradYear),
          cgpa: Number(sCgpa),
          active_backlogs: Number(sBacklogs),
          phone: sPhone,
        }),
      });
      setAuthToken(data.token);
      onAuthenticated(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRegisterCompany(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await apiFetch<{ token: string; user: SafeUser }>('/api/auth/register-company', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          name: cName,
          industry: cIndustry,
          location: cLocation,
          website: cWebsite,
          description: cDesc,
        }),
      });
      setAuthToken(data.token);
      onAuthenticated(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 grid lg:grid-cols-12 items-stretch">
      {/* Left Visual Editorial Column */}
      <div className="relative hidden lg:flex lg:col-span-5 flex-col justify-between overflow-hidden bg-slate-900 text-white p-10">
        <img
          src="/src/assets/images/campus_placement_hero_1798029736301.jpg"
          alt="University engineering campus atrium"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/60 to-slate-950/40" />

        <div className="relative z-10">
          <BrandLogo variant="light" size="lg" />
          <div className="mt-1.5 text-xs text-slate-300">Campus Placement &amp; Internship Management System</div>
        </div>

        <div className="relative z-10 max-w-md space-y-6 animate-fade-up">
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-white" style={{ textWrap: 'balance' }}>
            Centralized campus recruitment, built on relational integrity.
          </h1>
          <p className="text-sm leading-relaxed text-slate-200">
            Connect students, placement officers, and recruiters with automated eligibility verification, interview round tracking, offer governance, and live placement analytics.
          </p>

          {summary && (
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 pt-6 border-t border-white/20">
              <div>
                <div className="font-mono text-2xl font-semibold tabular-nums text-white">
                  <AnimatedNumber value={summary.totalStudents} />
                </div>
                <div className="text-xs text-slate-300">Registered students</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold tabular-nums text-white">
                  <AnimatedNumber value={summary.approvedCompanies} />
                </div>
                <div className="text-xs text-slate-300">Approved recruiters</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold tabular-nums text-white">
                  <AnimatedNumber value={summary.openJobs + summary.openInternships} />
                </div>
                <div className="text-xs text-slate-300">Open jobs &amp; internships</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold tabular-nums text-white">
                  <AnimatedNumber value={summary.placementPercentage} decimals={1} suffix="%" />
                </div>
                <div className="text-xs text-slate-300">Placement rate</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Auth Column */}
      <div className="lg:col-span-7 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16">
        <div className="w-full max-w-xl mx-auto">
          <div className="mb-8 lg:hidden">
            <BrandLogo variant="dark" size="md" />
            <div className="mt-1 text-sm text-slate-600">Campus Placement &amp; Internship Management System</div>
          </div>

          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              {mode === 'login' ? 'Sign in to your workspace' : mode === 'student' ? 'Student registration' : 'Company registration'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {mode === 'login'
                ? 'Access your role-based dashboard with seeded demo data or register a new account.'
                : mode === 'student'
                ? 'Creates user, student profile, and degree academic record inside one transaction.'
                : 'New companies start as Pending until approved by a placement officer.'}
            </p>
          </div>

          {/* Segmented Mode Switcher */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => { setMode('student'); setEmail(''); setPassword(''); setError(''); }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'student' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              New Student
            </button>
            <button
              type="button"
              onClick={() => { setMode('company'); setEmail(''); setPassword(''); setError(''); }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'company' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              New Company
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          {mode === 'login' && (
            <div className="space-y-6">
              <form onSubmit={handleLogin} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Email address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@demo.example"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Demo@123"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-800 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-900 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <span>{busy ? 'Signing in...' : 'Sign in'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-semibold text-slate-700">Quick-fill demo accounts</h3>
                  <span className="font-mono text-xs text-slate-500">Password: Demo@123</span>
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {DEMO_ACCOUNTS.map((acc) => {
                    const selected = email === acc.email;
                    return (
                      <button
                        key={acc.email}
                        type="button"
                        onClick={() => {
                          setEmail(acc.email);
                          setPassword('Demo@123');
                          setError('');
                        }}
                        className={`text-left rounded-lg border px-3.5 py-2.5 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
                          selected
                            ? 'border-blue-700 bg-blue-50/70 shadow-sm'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 truncate">{acc.label}</span>
                          <span className="text-[11px] font-medium text-slate-500 shrink-0 flex items-center gap-1">
                            {acc.role === 'Admin' && <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />}
                            {acc.role === 'Student' && <GraduationCap className="w-3.5 h-3.5 text-slate-500" />}
                            {(acc.role === 'Company' || acc.role === 'Pending') && <Building2 className="w-3.5 h-3.5 text-slate-500" />}
                            {acc.role}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-600 truncate">{acc.email}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500 truncate">{acc.note}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {mode === 'student' && (
            <form onSubmit={handleRegisterStudent} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full name</label>
                  <input required value={sName} onChange={(e) => setSName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">USN</label>
                  <input required value={sUsn} onChange={(e) => setSUsn(e.target.value)} placeholder="1RV23CS101" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Password (min 6)</label>
                  <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
                  <select value={sDept} onChange={(e) => setSDept(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                    {(summary?.departments ?? []).map((d) => (
                      <option key={d.department_id} value={d.department_id}>{d.code} — {d.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Graduation year</label>
                  <input type="number" required min={2024} max={2035} value={sGradYear} onChange={(e) => setSGradYear(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Current CGPA (0–10)</label>
                  <input type="number" step="0.01" min={0} max={10} required value={sCgpa} onChange={(e) => setSCgpa(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Active backlogs</label>
                  <input type="number" min={0} required value={sBacklogs} onChange={(e) => setSBacklogs(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone (optional)</label>
                <input value={sPhone} onChange={(e) => setSPhone(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-800 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-900 disabled:opacity-60 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{busy ? 'Creating account...' : 'Register student'}</span>
              </button>
            </form>
          )}

          {mode === 'company' && (
            <form onSubmit={handleRegisterCompany} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Company name</label>
                  <input required value={cName} onChange={(e) => setCName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Industry</label>
                  <input required value={cIndustry} onChange={(e) => setCIndustry(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Work email</label>
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Password (min 6)</label>
                  <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
                  <input value={cLocation} onChange={(e) => setCLocation(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Website (https://...)</label>
                  <input type="url" value={cWebsite} onChange={(e) => setCWebsite(e.target.value)} placeholder="https://company.example" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <textarea rows={2} value={cDesc} onChange={(e) => setCDesc(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-800 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-900 disabled:opacity-60 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{busy ? 'Submitting...' : 'Submit for approval'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
