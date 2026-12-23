export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function formatCompensation(amount: number, jobType: 'Job' | 'Internship'): string {
  if (jobType === 'Internship') {
    return `${formatInr(amount)} / mo`;
  }
  const lpa = amount / 100000;
  return `${formatInr(amount)} (${lpa.toFixed(1)} LPA)`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function statusTextColor(status: string): string {
  switch (status) {
    case 'Accepted':
    case 'Selected':
    case 'Approved':
    case 'Open':
    case 'Pass':
    case 'Verified':
      return 'text-emerald-700 font-medium';
    case 'Rejected':
    case 'Fail':
    case 'Absent':
    case 'Missing':
    case 'ERROR':
      return 'text-red-700 font-medium';
    case 'Pending':
    case 'Shortlisted':
    case 'Interview Scheduled':
    case 'On Hold':
    case 'Warning':
    case 'Draft':
      return 'text-amber-700 font-medium';
    case 'Under Review':
    case 'Applied':
    case 'Scheduled':
    case 'Completed':
      return 'text-blue-700 font-medium';
    default:
      return 'text-slate-600 font-medium';
  }
}

export function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/sql;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
