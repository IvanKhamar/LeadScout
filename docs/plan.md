# LeadScout — work plan

Source: [brief.md](brief.md) (copy of `F:\PROJECTS\LeadScout\LeadScout_TZ.md`, 2026-12-04, with the review additions:
Settings node, companyKey, two-part score, Status feedback loop, agency filter, ICP, golden set).
Goal: a solid MVP sent to Robomate **today**. Each phase ends with green CI; code goes through a branch and a PR
(rules: `F:\PROJECTS\CLAUDE.md`). Patterns are reused from `F:\PROJECTS\LeadTriage\LeadTriage`.

## Phases (MVP)

| # | Phase | What is delivered | Needs the user | Time box | Status |
|---|---|---|---|---|---|
| 0 | Bootstrap | Both `CLAUDE.md` files, `.gitignore`, `.gitattributes`, `.env.example`, README skeleton, `pyproject.toml` (uv, Python 3.13, ruff, pytest), `docker-compose.yml` (n8n pinned to LeadTriage's version, `127.0.0.1:5679`), `n8n/init/` (credentials from `.env`), `tools/export_workflows.py`, `tools/set-secret.ps1`, workflow-export test, CI (ruff + pytest + gitleaks), Dependabot, public repo `LeadScout` | create the n8n owner account at `localhost:5679` | 45 min | done |
| 1 | Sources and ICP | `docs/sources.md` (exact DOU RSS URLs, robots.txt and terms, real sample items, slug format, company-page format, audience check), `docs/decisions.md` (sources: DOU yes, robota.ua yes/no, LinkedIn no), `docs/icp.md` from Robomate's public site | — (read and agree with the ICP) | 45 min | done |
| 2 | Guided build 1 | User builds in the UI: Manual + Schedule triggers → `Settings` → HTTP Request + XML (one feed per item from Settings; RSS Read cannot set a User-Agent) → Normalise (companyKey) → fresh filter → keyword / agency filter. Claude exports, reviews, suggests fixes | builds the nodes | 1.5 h | done |
| 3 | Airtable + guided build 2 | `docs/airtable-schema.md`, `tools/airtable_setup.py` (3 tables as code); user: base, scoped token, views. Then build: group by companyKey → signal score → dedupe with Status → upsert Companies → upsert Signals | base, token (`set-secret.ps1`), views; builds the nodes | 2 h | done |
| 4 | LLM + guided build 3 | Prompt (ICP + delimiters + JSON schema), Gemini via HTTP Request, call cap, validation Code node (invalid → NeedsReview), final score; golden set (user scores 10–15 companies) + `tools/golden_check.py` | Gemini key (`set-secret.ps1`); scores the golden set; builds the nodes | 2 h | done |
| 5 | Errors | Error workflow → `Errors` table (Claude builds, user walks through and changes one thing), Retry On Fail on HTTP / Airtable nodes | changes one thing in it | 30 min | done |
| 6 | Ship | Export, README (story, Mermaid diagram, decisions, ethics and limits, run steps, who built what, golden-set result, "in production I would add"), screenshots, `docs/loom-script.md` (Ukrainian bullets, 4–5 min), tag `v1.0` | screenshots; records the Loom; sends it | 1 h | done |

After the MVP is sent (only if asked): Telegram digest, Source B, scoring by signal frequency over time, a small web
page with the leads.

## Decisions the brief leaves open (proposed)

1. **No FastAPI service.** LeadTriage needed one for intake; here everything happens inside n8n, and the interview
   change will be in n8n too. Normalise, signal score and LLM-output validation are Code nodes the user writes with
   guidance (JavaScript, short, commented). Python is only for tooling: Airtable schema, export, golden check, tests.
2. **Settings = one `Set` node** at the start, read by later nodes with `$('Settings').item.json.<name>`. An Airtable
   `Settings` table would be editable without n8n, but it adds a read call and a failure point; the Set node is enough
   for an interview demo.
3. **Gemini via HTTP Request** (like LeadTriage): the raw request and response are visible, and the model comes from
   env. `LLM_MODE=gemini|mock` in the MVP; a Claude branch only if time remains (README says "Claude behind the same
   switch is a 1-node change").
4. **Golden check runs the real n8n prompt.** The qualification is a small sub-workflow "Qualify company" (called by
   the main workflow with Execute Workflow). A test-only webhook on it lets `tools/golden_check.py` send the golden
   companies and compare the scores, so the prompt exists only once, in n8n.
5. **One Airtable base `LeadScout`** with its own token, scoped to that base only (`data.records:read/write`;
   `schema.bases:write` once for the schema script, then removed).
6. **Port 5679** and compose project `leadscout`, so LeadTriage (5678) can run at the same time.
7. **Signal score formula** (first version, weights in Settings):
   `signalScore = min(100, Σ roleWeight(title) × recencyFactor(publishedAt))`, where role weights favour
   repetitive-work roles (operator, order processing, data entry = high; generic sales/support = medium) and recency
   falls from 1.0 (today) to 0.5 (end of the freshness window).

## Log

- 2026-12-04: brief reviewed, additions accepted; plan written.
- 2026-12-04, phase 0: repo, compose, init, CI; gitleaks false positive and the SQLite lock fixed in PR #1.
- 2026-12-04, phase 1: DOU RSS, 7 categories, 7-day window; company-page enrichment dropped and robota.ua skipped
  (DOU terms and bot protection: `decisions.md` D2, D3); ICP from Robomate's cases (`icp.md`).
- 2026-12-05, phase 2: user built triggers → Settings → feeds (HTTP Request + XML) → Normalise → Fresh only → Mark
  exclusions → Not excluded. First run 175 → 116 → 99; exclusion lists tuned (agencies, military units vs milTech: D7).
- 2026-12-05, night: prepared what does not need the user, for phases 3–6: Airtable schema + `airtable_setup.py`,
  Code-node snippets with JS tests (`n8n/snippets/`), prompt and validation (D8), golden set draft + `golden_check.py`
  (D9), error workflow, `docs/build-guide.md`, README draft, `docs/loom-script.md`. The user still builds the nodes,
  scores the golden set and records the Loom.
- 2026-12-06, phase 3: base and tables created by `airtable_setup.py`; user built Score signal → Group by company →
  Known companies → Decide what to score → Company rows → Save companies → Signal rows → Save signals. First run: 81
  companies, 96 vacancies. The export now rewrites Airtable nodes to the env base and table names (gitleaks, any base).
- 2026-12-06, phase 4: user built the "Qualify company" sub-workflow (two entries, prompt, Gemini / mock switch,
  validation) and the main-workflow end (call cap, Execute Workflow, final score, save). Fixed: Airtable 2.2+ returns
  `fields` (the Status loop read nothing), Final score mode. Golden set: 9/15 → about 11/15 after prompt v2 (D9).
- 2026-12-06, phase 5: LeadScout main uses the `LeadScout errors` workflow; the user added the run mode (`manual`,
  `trigger`, `webhook`) to each error message; tested with the Error Trigger's sample data → a row in `Errors`.
  LeadScout main is published: it runs daily at 09:00.
- 2026-12-06, phase 6: Airtable view *Today's leads* (Status none of contacted / not a fit, FinalScore ≥ 50; 7 leads
  after re-scoring with prompt v2), screenshots in the README, tag `v1.0`. Left for the user: the Loom
  (`docs/loom-script.md`).
