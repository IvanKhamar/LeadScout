# Build guide: phases 3–5

The node list for the next guided builds. Code for every Code node is ready in [`n8n/snippets/`](../n8n/snippets/)
(tested by `tests/snippets.test.mjs`): open the file, copy all, paste into the node. Claude Code still explains each
node when you build it; this page is the map.

## Before you start (once, ~10 min)

1. Airtable base + token, then `tools/airtable_setup.py`: steps in [airtable-schema.md](airtable-schema.md).
2. Gemini key: `powershell -ExecutionPolicy Bypass -File tools\set-secret.ps1 GEMINI_API_KEY`, and set `LLM_MODE=gemini` in `.env` (keep
   `mock` until the mock run works).
3. Reload the secrets into n8n and import the error workflow:
   `docker compose stop n8n ; docker compose run --rm n8n-init ; docker compose up -d`
   (export your UI edits first: `uv run python tools/export_workflows.py`; the init re-imports the files in git).

## Phase 3: from vacancies to Airtable (main workflow, after "Not excluded")

| # | Node | Type and settings | Snippet / what to set |
|---|---|---|---|
| 1 | **Score signal** | Code, Run Once for Each Item | `3-1-score-signal.js` |
| 2 | **Group by company** | Code, Run Once for All Items | `3-2-group-by-company.js` |
| 3 | **Known companies** | Airtable → Record → **Search**, base `{{ $env.AIRTABLE_BASE_ID }}` (By ID), table `Companies`. Options → Output Fields: `CompanyKey`, `Status`, `FitScore`, `ScoredAt`. Node settings: **Execute Once** on, **Always Output Data** on | Execute Once: one search, not one per company. Always Output Data: an empty table still lets the run continue |
| 4 | **Decide what to score** | Code, Run Once for All Items | `3-3-decide-what-to-score.js` (the Status loop) |
| 5 | **Company rows** | Code, Run Once for Each Item | `3-3b-company-rows.js` (exactly the Airtable fields, never `Status`) |
| 6 | **Save companies** | Airtable → **Create or Update**, table `Companies`, **Map Automatically**, match on `CompanyKey`, Typecast on, Retry On Fail on | Pick base and table From list (the match-column list loads); the export switches them to `$env` and the table name |
| 7 | **Signal rows** | Code, Run Once for All Items | `3-4-signal-rows.js` |
| 8 | **Save signals** | Airtable → **Create or Update**, table `Signals`, match on `Link`, **Map Automatically**, Typecast on, Retry On Fail on | |

Check: run with the workflow; Airtable shows companies with a SignalScore and their vacancies linked. Set one company
to `not a fit`, run again: it is gone from the run (the Status loop works).

## Phase 4: the LLM

### Sub-workflow "Qualify company" (new workflow)

| # | Node | Type and settings | Snippet / what to set |
|---|---|---|---|
| 1 | **From LeadScout main** | When Executed by Another Workflow, input data mode: Accept all data | |
| 2 | **Golden test** | Webhook, POST, path `leadscout-golden`, Authentication: Header Auth → *LeadScout golden webhook token*, Respond: When Last Node Finishes, Response Data: First Entry JSON | Test-only entry for `tools/golden_check.py` |
| 3 | **Build prompt** | Code, Run Once for Each Item. Both entries connect here | `4-1-build-prompt.js` (the prompt) |
| 4 | **Gemini on?** | If: `{{ $env.LLM_MODE }}` is equal to `gemini` | true → 5, false → 6 |
| 5 | **Ask Gemini** | HTTP Request, POST `https://generativelanguage.googleapis.com/v1beta/models/{{ $env.GEMINI_MODEL }}:generateContent`, Authentication: Generic → Header Auth → *LeadScout Gemini key*, body JSON (below). Settings: Retry On Fail (2 tries, 5000 ms), **On Error: Continue**. Options → Batching: 1 item, 4000 ms (free-tier rate limit) | |
| 6 | **Mock answer** | Code, Run Once for Each Item | `4-2-mock-answer.js` |
| 7 | **Validate answer** | Code, Run Once for Each Item. Both 5 and 6 connect here | `4-3-validate.js` |

Body of **Ask Gemini** (Specify Body: Using JSON, expression):

```
{{ JSON.stringify({ systemInstruction: { parts: [{ text: $json.system }] }, contents: [{ role: 'user', parts: [{ text: $json.user }] }], generationConfig: { responseMimeType: 'application/json', responseJsonSchema: $json.schema, maxOutputTokens: Number($env.LLM_MAX_TOKENS) || 1500, temperature: 0.2 } }) }}
```

Publish the sub-workflow (the webhook works only when it is published). Then `uv run python tools/golden_check.py`
compares the prompt with your scores in `tests/golden/golden-set.json` (check and correct the draft scores first:
they are Claude Code's guesses, the human column must be yours).

### Main workflow, after "Save signals"

| # | Node | Type and settings | Snippet / what to set |
|---|---|---|---|
| 8 | **Companies to score** | Code, Run Once for All Items | `3-5-companies-to-score.js` (the call cap) |
| 9 | **Qualify company** | Execute Workflow → *Qualify company* (from list), mode: Run once with all items | |
| 10 | **Final score** | Code, Run Once for Each Item | `4-4-final-score.js` |
| 11 | **Save scores** | Airtable → Create or Update, table `Companies`, match on `CompanyKey`, Map Automatically, Typecast on, Retry On Fail on | |

## Phase 5: errors

The workflow `LeadScout errors` comes from git (`n8n/workflows/leadscout-errors.json`, built by Claude Code): Error
Trigger → error record (no payload, e-mails masked) → Airtable `Errors`. In **LeadScout main** → Settings (the
workflow settings, ⋯ menu) → **Error workflow**: `LeadScout errors`. Then walk through it and change one thing
yourself, for example add the run's mode (manual or schedule) to the record.

Test it: break the feed URL in Settings for a moment, run, see the row in `Errors`, put the URL back.
