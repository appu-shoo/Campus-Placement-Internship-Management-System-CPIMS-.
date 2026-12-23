# CPIMS Phase 2: Flask backend (Windows 11)

Needs Python 3.10+ and the Phase 1 database.

1. In MySQL Workbench (as root), edit the password in `database/create_app_user.sql` and run it.
2. In PowerShell, inside `Campus_Placement_WebApp`:
```powershell
py -m venv venv
.\venv\Scripts\python -m pip install -r requirements.txt
copy .env.example .env
.\venv\Scripts\python -c "import secrets; print(secrets.token_hex(32))"
notepad .env
```
Put the printed value in `SECRET_KEY` and your password in `DB_PASSWORD`.

3. Run `.\venv\Scripts\python backend\app.py`, then open http://127.0.0.1:5000
4. Test with `.\venv\Scripts\python -m pytest -q` (4 tests).

| URL | Result |
|---|---|
| `/` | Live counts from MySQL |
| `/health` | Database connection check |
| `/api/departments` | Department list |
| `/api/jobs?type=Job` or `Internship` | Open positions |

Errors: a 503 means MySQL is stopped or `.env` credentials are wrong (see the terminal log).
`SECRET_KEY is missing` means `.env` was not created (check it isn't saved as `.env.txt`).

## Project record
Done: Phases 1 and 2. Next: Phase 3 (registration, login, roles, CSRF protection).
Use `database.transaction()` for multi-step writes and `%s` parameters for all values.
