# ONE MORE: Backend

The API behind the ONE MORE web app. It receives a cutting problem (fabric size and pattern pieces), runs a solver as a background job, checks the result and returns the layout.

Goal of the problem: fit as many complete sets of pieces as possible on one fabric sheet, with at least 1 mm between pieces.

> **Status:** `optimized` first builds a rectangle grid plus staggered circle rows when the input has one rectangle and one circle type. It then runs the ONE MORE Dynamic solver (3 mm grid, no 400-piece cap), retaining whichever valid layout has more complete sets. Other inputs use Dynamic alone. `baseline` retains the original shelf solver for comparison. The official BTC checker has the final say on competition results.

## Quick start

You need Python 3.11. Run these commands inside the `backend` folder.

Windows (PowerShell):

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m uvicorn app.main:app --port 8000
```

macOS or Linux:

```bash
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn app.main:app --port 8000
```

Then open <http://127.0.0.1:8000/docs> to try the API in your browser.

### Use it with the frontend

Set `VITE_API_MODE=http` in `frontend/.env.local`, then run `npm run dev` in the `frontend` folder. The frontend forwards `/api` to `http://127.0.0.1:8000`.

## How it works

1. The web app sends the problem to `POST /api/v1/jobs`.
2. The job waits in a queue. Jobs run one at a time.
3. The server starts the solver as a separate process with a time limit.
4. The checker verifies the solver output. An invalid layout is never published.
5. The web app polls the job until it is `succeeded` or `failed`, then downloads the layout.

## API

The full contract is in [docs/API_CONTRACT.md](../docs/API_CONTRACT.md).

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/health` | Server status and solver version |
| POST | `/api/v1/jobs` | Create a job |
| GET | `/api/v1/jobs` | List jobs, newest first |
| GET | `/api/v1/jobs/{job_id}` | Job status and metrics |
| GET | `/api/v1/jobs/{job_id}/placements` | The finished layout (`409` if the job has not succeeded) |

Example request body for `POST /api/v1/jobs`:

```json
{
  "instance": {
    "L": 6000,
    "W": 1500,
    "pieces": [
      {"id": "R1", "quantity": 2, "vertices": [[0, 0], [60, 0], [60, 80], [0, 80]]},
      {"id": "C1", "quantity": 1, "radius": 50}
    ]
  },
  "mode": "optimized",
  "time_limit_s": 60
}
```

Rules for the input:

- Sizes are in millimetres. `L`, `W`, `quantity` and `radius` are whole numbers.
- A piece has either `vertices` (a polygon, counter-clockwise) or `radius` (a circle).
- Up to 30 piece types, 40 pieces per set, 256 vertices per polygon.
- `time_limit_s` is between 5 and 120.

Job status goes `queued` → `running` → `succeeded` or `failed`. When a job fails, the `error` field says why.

## Project layout

```
app/
  main.py      routes and server setup
  schemas.py   input validation
  jobs.py      job queue, running the solver, saving files
solver/
  cli.py       command line entry point
  baseline.py  simple comparison algorithm
  one_more/    optimized Dynamic solver and web adapter
  checker.py   geometry checks and upper bound
tests/         API and checker tests
```

## Plugging in a real solver

The solver also runs without the server:

```
python -m solver.cli input.json placements.json
```

The built-in CLI uses `one_more/` for `mode=optimized` and `baseline.py` for `mode=baseline`. To replace the CLI, set `SOLVER_CMD` to your own program (use `/` in paths). The server calls it like this:

```
<SOLVER_CMD> input.json output.json --time-limit 58 --mode optimized --seed 1
```

`--time-limit` is 2 seconds less than the job's `time_limit_s`. Your solver should rewrite `output.json` every time it finds a better layout, replacing the file in one step so it is never half-written. If the solver runs too long, it is stopped and the last saved layout is used.

## Settings

All are optional environment variables.

| Variable | Default | Meaning |
|---|---|---|
| `DATA_DIR` | `backend/data` | Where job files and logs are stored |
| `SOLVER_CMD` | built-in solver | External solver command |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Web origins allowed to call the API directly |

## Tests

```powershell
.\.venv\Scripts\python -m pytest -q
```

On macOS or Linux, use `.venv/bin/python -m pytest -q`.

## Limitations

- `metrics.valid` comes from this project's own checker, not the official contest checker.
- `progress` is always `null`, and `best_n` is filled in only when the job ends.
- Run a single server process. Do not use `--workers`.
