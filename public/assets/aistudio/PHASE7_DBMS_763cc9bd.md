# CPIMS Phase 7: Advanced DBMS

## Install (your data is kept)
In MySQL Workbench, **as root**, run these from `database/` in this order:

`08_functions.sql` -> `06_views.sql` -> `07_procedures.sql` -> `09_triggers.sql` -> `verify_phase7.sql`

Functions come first because a view uses one. Verification should show 5 views, 5 procedures,
3 functions, 10 triggers. Then run `05_queries.sql` and `11_transactions.sql` for the demonstrations.
**The app now needs these scripts.** Without them, applying and changing status fail.

Starting from nothing: `01, 02, 03, 04, 10, 08, 06, 07, 09`, then `create_app_user.sql`.
Run `04` before `09`: the sample data loads finished records that the triggers would refuse.

Tests: `.\venv\Scripts\python -m pytest -q` (39 tests).

## Where each requirement is
| Requirement | File | What to show |
|---|---|---|
| Joins, grouping, nested and correlated queries, CRUD | 05 | Queries 1-9 |
| Indexing and EXPLAIN | 10, 05 | Query 10: with and without the index |
| Views (5) | 06 | `SELECT * FROM vw_department_placement;` |
| Procedures (5) | 07 | `CALL sp_check_eligibility(2, 1);` `CALL sp_placement_statistics();` |
| Functions (3) | 08 | `SELECT fn_placement_percentage(NULL);` |
| Triggers (10) | 09 | Try an invalid update (below) |
| COMMIT, ROLLBACK, SAVEPOINT, ACID | 11 | Run top to bottom; isolation uses two tabs |

Show a trigger refusing a change made directly in Workbench:
```sql
UPDATE applications SET status='Shortlisted', rejection_reason=NULL
WHERE application_id = (SELECT id FROM (SELECT MIN(application_id) id FROM applications
                        WHERE status='Rejected') x);
-- Error 1644: Cannot change Rejected to Shortlisted.
```

## How the app uses the database
| Action | Database object |
|---|---|
| Student registration | `sp_register_student` (own transaction) |
| Apply | `sp_apply_for_job`, checked by a trigger using `fn_is_eligible` |
| Any status change | `sp_update_application_status` |
| Status history, status notifications, cancelling pending interviews | Triggers |
| Offer and interview rules | Triggers, as a second line behind the Python checks |

## Changed from Phase 6
- Python no longer writes status history or status notifications; triggers do, so there are no duplicates.
- Students now also get a status notification when an interview is scheduled or cancelled.
- `04_sample_data.sql`: added a `WHERE` so Workbench safe-update mode does not stop it.

## Project record
Done: Phases 1-7. Next: Phase 8 (Chart.js analytics, CSV/Excel/PDF exports; add pandas, openpyxl, reportlab).
The views in 06 are ready to feed charts and exports.
- Eligibility exists in two places: `services/eligibility.py` (gives reasons) and `fn_is_eligible` (enforces).
  Change both together; `tests/test_phase7.py` fails if they disagree.
- Placement percentage = students with any accepted offer / all students. CTC figures use accepted jobs only.
- Still open: offers cannot be re-issued after Rejected or Expired; no admin page for notifications;
  student marks are not verified; login attempt limiting (Phase 9); icons, loading indicators,
  empty-state illustrations.
