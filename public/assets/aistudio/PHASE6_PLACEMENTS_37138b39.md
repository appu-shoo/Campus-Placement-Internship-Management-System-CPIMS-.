# CPIMS Phase 6: Interviews and placement offers

No new dependencies and no database changes.
Run `.\venv\Scripts\python backend\app.py`; test with `.\venv\Scripts\python -m pytest -q` (34 tests).

## What was added
| Role | Features |
|---|---|
| Student | Interview schedules and results, placement offers, accept or reject |
| Company (own candidates) | Schedule, reschedule, cancel, record results and feedback, issue offers, set joining dates |
| Admin | All of the above, interview rounds, placement report with totals and filters |

## Interview rules
- Only Shortlisted candidates can be scheduled; the status then becomes Interview Scheduled.
- One pending round at a time. The next round needs a Pass in every earlier one, in round order.
- Times must be in the future. Online needs an http(s) link, Offline needs a venue.
- A result can be recorded before the interview time (handy for demos), and corrected until a later round exists.
- Cancelling the only interview returns the application to Shortlisted.
- Selection is refused while any round is pending or not passed. Shortlisted candidates with no rounds can be selected.
- Students see results, not interviewer feedback.

## Offer rules
- Only Selected candidates, one offer per application, amount above zero, dates not in the past.
- A student can accept only one offer in total (job or internship).
- Unanswered offers become Expired the day after the reply date (checked whenever offers are opened).
- Average and highest CTC count accepted job offers only; monthly stipends are not mixed in.

## Demo walkthrough
1. As the company, open a candidate with status Applied and move them to Shortlisted.
2. Schedule the Aptitude Round, record Pass, then move them to Selected.
3. Issue an offer, log in as that student, open **Offers** and accept.
4. As admin, open **Placements**.

## Project record
Done: Phases 1-6. Next: Phase 7 (queries, views, procedures, functions, triggers, transactions: scripts 05-09 and 11).
- Rules live in `backend/services/` (applications, eligibility, interviews, offers). Database routines must match them.
- Python writes status history and notifications. If triggers take this over, remove the Python inserts
  (`_history`, `notify`) or rows will double.
- Phase 7 needs `log_bin_trust_function_creators` or an admin account to create functions and triggers if
  MySQL binary logging is on (the default).
- Still open: offers cannot be re-issued after Rejected or Expired; no admin page for sending or deleting
  notifications; student marks are not verified; login attempt limiting (Phase 9);
  icons, loading indicators and empty-state illustrations.
