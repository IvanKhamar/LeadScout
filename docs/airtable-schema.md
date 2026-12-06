# Airtable schema

One base, `LeadScout`, three tables. The schema is code: [`tools/airtable_setup.py`](../tools/airtable_setup.py)
creates it (safe to run again, it only adds what is missing).

## Setup (the user, once)

1. Create an empty base `LeadScout` in Airtable. Its id is in the URL: `https://airtable.com/appXXXX/...` → the
   `app...` part.
2. Create a personal access token at `https://airtable.com/create/tokens`:
   - scopes: `data.records:read`, `data.records:write`, `schema.bases:read`, and **for the first run only**
     `schema.bases:write`;
   - access: **only the `LeadScout` base**.
3. Save both without pasting them anywhere else:
   ```
   powershell -ExecutionPolicy Bypass -File tools\set-secret.ps1 AIRTABLE_TOKEN
   powershell -ExecutionPolicy Bypass -File tools\set-secret.ps1 AIRTABLE_BASE_ID
   ```
4. Create the tables: `uv run python tools/airtable_setup.py`. Then remove `schema.bases:write` from the token.
5. Load the token into n8n: `docker compose stop n8n ; docker compose run --rm n8n-init ; docker compose up -d`.
6. Make the views in the UI (the API cannot): see the end of this file.

## Companies — one row per company (upsert key `CompanyKey`)

| Field | Type | Written by | Meaning |
|---|---|---|---|
| `CompanyKey` | text (primary) | workflow | DOU slug, e.g. `btry-energy` (D4) |
| `Company` | text | workflow | name as DOU shows it |
| `DouUrl` | URL | workflow | `https://jobs.dou.ua/companies/<slug>/`, the link a sales person opens |
| `Status` | select | **sales person** | empty = new · `to contact` · `contacted` · `not a fit`. The workflow never writes it |
| `FinalScore` | number | workflow | `0.4 × SignalScore + 0.6 × FitScore` (weights in Settings) |
| `SignalScore` | number | workflow | 0–100, from the vacancies: role weight × recency, summed, capped |
| `FitScore` | number | LLM | 0–100, how well the company fits Robomate's ICP |
| `SignalCount` | number | workflow | vacancies seen in this run's window |
| `Roles` | long text | workflow | the vacancy titles, one per line |
| `Industry`, `Size` | text | LLM | from the "About the company" part of the vacancy; `unknown` if not stated |
| `Process` | long text | LLM | the repetitive process behind the vacancies that a robot could take over |
| `Angle` | long text | LLM | a suggested first sentence for outreach, pointing to a published Robomate case |
| `Reasoning` | long text | LLM | one or two sentences: why this score |
| `NeedsReview` | checkbox | workflow | the LLM answer was invalid or the call failed; the row keeps only the signal score |
| `Issues` | long text | workflow | what the validation found |
| `LastSeen` | date-time | workflow | the newest vacancy date |
| `ScoredAt` | date-time | workflow | when the LLM last scored it (re-scored after `rescoreAfterDays`) |
| `Model` | text | workflow | `gemini-...` or `mock` |
| `Notes` | long text | sales person | free notes |

**The Status loop.** Before scoring, the workflow reads `CompanyKey`, `Status` and `ScoredAt` of the known
companies:

- `not a fit`: skipped completely, never scored again;
- `contacted`: its new vacancies are still saved as Signals, but the LLM is not called;
- scored less than `rescoreAfterDays` ago: no new LLM call either.

## Signals — one row per vacancy (upsert key `Link`)

| Field | Type | Meaning |
|---|---|---|
| `Link` | text (primary) | vacancy URL without `?utm_source=...` |
| `Title` | text | vacancy title |
| `Company` | link to Companies | the record id from the Companies upsert |
| `CompanyKey` | text | the slug again, readable without opening the link |
| `Source` | text | `dou:<Category>` |
| `City` | text | locations from the title |
| `PublishedAt` | date-time | `pubDate` of the feed item |
| `RoleWeight` | number | the weight the title got from Settings (30 / 20 / 10) |
| `Snippet` | long text | first 300 characters, e-mails and phone numbers removed |

## Errors — one row per failed execution

`Workflow`, `Node`, `Message` (e-mails masked, 500 characters max), `ExecutionId`, `OccurredAt`. Written by the
`LeadScout errors` workflow.

## Views (make in the UI)

- **Companies → Today's leads:** filter `Status` is none of `contacted`, `not a fit` (empty counts as new), `FinalScore` ≥ 50; sort `FinalScore`
  descending. This is the sales person's list.
- **Companies → Needs review:** filter `NeedsReview` is checked.
- **Companies → Not a fit:** filter `Status` = `not a fit` (shows what the feedback loop skips).
- **Signals → Grid grouped by `Company`.**
