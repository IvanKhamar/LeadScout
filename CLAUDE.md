# LeadScout

Test task for **Robomate** (AI Automation Developer, stage 2): an automation that finds potential clients without
manual work. LeadScout reads public job boards, treats vacancies for manual, repetitive roles as signals, scores the
companies behind them (rules + LLM) and keeps a daily list in Airtable for a sales person. n8n + Gemini + Airtable.
The brief is `docs/brief.md`; phases, decisions and their status are in `docs/plan.md`.

## Who builds what

- **The user builds the main n8n workflow himself in the n8n UI**, guided one node at a time: what the node is for,
  which settings and expressions, what he should see in the output. Wait for his result before the next step. Do not
  import a finished main workflow. After he builds a part, export it (`tools/export_workflows.py`), review the JSON
  and suggest fixes.
- Claude Code builds the frame: repo, compose, init, tools, docs, prompt text, README, Loom outline. The error
  workflow may be built by Claude Code; the user walks through it and changes one thing.
- Explain each new node or concept in 1–2 sentences, mapped to what he knows (PHP/OpenCart, C#, FastAPI, LeadTriage).
- Steps that need the user (n8n owner account, Airtable base and token, Gemini key, screenshots): one step at a time.
  Never ask him to paste a key into the chat: `tools/set-secret.ps1`.
- The README says honestly what Claude Code built and what the user built.

## Design rules

- Every tunable value lives in the first `Settings` node (keywords, agency exclusions, freshness window, threshold,
  weights, LLM call cap, source URLs): a live change in the interview is one field.
- Dedupe and upsert by `companyKey` (DOU company slug, else a normalised name) and by signal `Link`.
- `FinalScore = wSignal·signalScore + wFit·fitScore`; "not a fit" companies are never scored again.
- Only public company-level data; no personal data, no LinkedIn, polite fetching (User-Agent, pauses, few calls).

## Security (the repository is public)

- Secrets (`AIRTABLE_TOKEN`, `GEMINI_API_KEY`, `GOLDEN_WEBHOOK_TOKEN`, `N8N_ENCRYPTION_KEY`) live only in the
  git-ignored `.env` or in n8n's encrypted credential store. `.env.example` has fake values. Never print secrets.
- Vacancy text is untrusted input: inside delimiters in the prompt; model output is only data (validated, nothing
  sent because of it, no auto-outreach).
- Workflow export: no credential values, no `pinData`. `tests/test_workflows.py` checks it; CI runs gitleaks.
- n8n publishes its port on `127.0.0.1:5679` only (LeadTriage uses 5678).

## Commands

```
docker compose stop n8n                    # the init needs n8n stopped (one SQLite file)
docker compose run --rm n8n-init           # import credentials (from .env) and workflows
docker compose up -d                       # n8n at http://localhost:5679
uv run python tools/export_workflows.py    # UI edits -> n8n/workflows/ (cleaned)
uv sync ; uv run pytest ; uv run ruff check . ; uv run ruff format --check .
```

In the Claude sandbox uv needs `UV_CACHE_DIR` and `UV_PYTHON_INSTALL_DIR` in the scratchpad and `UV_LINK_MODE=copy`.
Push only after all CI steps pass locally, each exit code checked. Code goes through a branch and a PR; direct pushes
to `main` are for docs only.
