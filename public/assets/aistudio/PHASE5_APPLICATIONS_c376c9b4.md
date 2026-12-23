# CPIMS Phase 5: Job postings, eligibility and applications

No new dependencies and no database changes. Your existing Phase 1 database works as it is.
Run `.\venv\Scripts\python backend\app.py`; test with `.\venv\Scripts\python -m pytest -q` (27 tests).

## What was added
| Role | Features |
|---|---|
| Student | Jobs and internships with eligibility shown, reasons and missing skills, apply, track, withdraw |
| Company (approved only) | Create, edit, publish, close, delete own postings; applicants, candidate details, resume, status updates, recruitment history |
| Admin | Jobs, internships, all applications with filters; add student; edit company and see its history |

## Rules
- Eligibility (`backend/services/eligibility.py`): company approved and active, posting Open, deadline not passed,
  CGPA, active backlogs, graduation year, department, all required skills. Checked again on the server at apply time.
- Status flow: Applied -> Under Review -> Shortlisted -> Selected. Rejected is possible from any of these and needs a reason.
  `Interview Scheduled` is set by Phase 6.
- A student can withdraw until Selected or Rejected, and cannot reapply to the same posting.
- Each status change saves status, history and (when staff make it) a notification in one transaction.
- A posting with applications cannot be deleted, only closed. New postings start as Draft.
- A company cannot see the personal details or resume of a withdrawn application.

## Try it
| Do this | Expected |
|---|---|
| `student02` opens Software Developer Intern | Not eligible, with reasons |
| `company01` creates a posting, then publishes it | Visible to students only after publishing |
| An eligible student applies twice | Second attempt refused |
| `company01` rejects with no reason | Refused |
| `company02` opens a `company01` application URL | 404 |
| Log in as `company10` (pending), open `/company/jobs` | 403 |

## Also fixed
- Open jobs of deactivated companies were still listed in `/api/jobs` and counted on the home and student pages.
- A missing page now shows an error page instead of raw JSON (`/api/` still returns JSON).

## Notes
- Sample job deadlines are 45 days after you ran `04_sample_data.sql`. Re-run scripts 01-04 and 10 shortly before your demo.
- Some sample applications no longer match a student's current profile if you edit marks or skills; this is expected.

## Project record
Done: Phases 1-5. Next: Phase 6 (interview rounds, scheduling, results, placement offers, accept/reject).
- Application status changes go through `services/applications.py`; extend it for `Interview Scheduled`.
- Phase 7: history rows are written by Python today. If a trigger writes them, remove `_history()` or rows will double.
  Stored procedures for apply and eligibility must match `services/`.
- Still open: admin does not verify student-entered marks; login attempt limiting (Phase 9);
  icons, loading indicators and empty-state illustrations from the UI list.
