# LeadScout — technical brief for Claude Code

Test task for **Robomate** (AI Automation Developer, stage 2). Their wording: *build an automation that finds
potential leads or clients without manual work; any field, any channels, any tools; then record a short Loom that
explains the solution and why it was built this way.* They judge the **approach and its explanation**, and the final
interview will ask the user to **change the solution live**. The repository is **public**.

Deadline: the user wants to send a solid MVP **today**. Scope everything to fit one long working day; extras only
after the MVP is sent.

Work as in the user's other projects: first `docs/plan.md`, wait for his OK, then phases. Follow
`F:\PROJECTS\CLAUDE.md`. Reuse what already works in `F:\PROJECTS\LeadTriage\LeadTriage` (compose layout, n8n init
container for credentials, `tools/export_workflows.py` that strips `pinData`, the workflow-export test, gitleaks in
CI, `tools/set-secret.ps1`). Read that repo first; do not reinvent it.

## 0. Who builds what (important)

The user must be able to explain every node and change any of them in the interview. So:

- **Claude Code builds the frame:** repository, docs, `docker-compose.yml`, credentials init, Airtable schema script,
  source research, the LLM prompt, any small Python helper, export/check tooling, README, the Loom outline.
- **The user builds the main n8n workflow himself in the n8n UI**, guided by Claude Code one node at a time: what the
  node is for, which settings, which expressions, what he should see in the output. Claude Code does not import a
  finished main workflow. After he builds a part, Claude Code exports it, reviews the JSON and suggests fixes.
- The error workflow and the digest may be built by Claude Code if time is short, but the user walks through them
  and changes one thing himself.

## 1. Folder and repository

```
F:\PROJECTS\LeadScout\
  CLAUDE.md             # "Sessions open here; the repo and rules live in LeadScout/" + @LeadScout/CLAUDE.md
  LeadScout\            # git repo, public GitHub repo "LeadScout"
```

Copy this brief to `docs/brief.md`. Use a different n8n port from LeadTriage (e.g. `127.0.0.1:5679`) so both stacks
can run, or document that LeadTriage must be stopped.

## 2. The idea (the story for the README and the Loom)

**Field: AI automation for businesses** (the same business Robomate is in).

A company that posts job openings for manual, repetitive roles is a company with processes worth automating:
customer support operators, order processing managers, data entry, back-office, call centre, dispatchers.
LeadScout watches public job boards every morning, finds such companies, asks an LLM whether each one looks like a
good automation client and why, and gives the sales person a short daily list of companies with a suggested angle
for the first message.

The **lead is a company**, not a vacancy. Vacancies are *signals*; several signals from one company raise its score.

**ICP (Ideal Customer Profile)** is written from Robomate's own public site (services, cases, typical clients): segment,
size, typical pains. It lives in `docs/icp.md`, goes into the LLM prompt, and opens the Loom: "this finds clients for
*you*". Do not invent facts about Robomate: only what their site says.

## 3. Sources (verify before using)

- **Source A — DOU jobs RSS** (public). DOU job lists offer RSS feeds. Find the exact feed URLs for the chosen
  categories and/or search keywords (e.g. Support, Sales, operations, "оператор", "обробка замовлень", "data entry"),
  check `robots.txt` and DOU's terms, and record the decision in `docs/decisions.md`.
- **Source B — optional, only if its terms allow it:** robota.ua public vacancy endpoints (non-IT companies, where
  manual work is more common). If the terms are unclear, skip it and say so in the README.
- **Not used, on purpose:** LinkedIn (its terms forbid scraping), scraping sites without an API or feed, any personal
  data. Only company-level public data: company name, company page URL, vacancy title, city, date, link, a short
  description snippet. Polite fetching: identify the client in User-Agent, a few seconds between requests, few calls
  per run.
- **Audience check (phase 1):** DOU is mostly IT companies, which may already automate a lot. Look at real feed items
  first. If the Support/Operations companies there look like weak clients, that argues for Source B, or for an honest
  README note: "the MVP source is IT-skewed; production would add non-IT boards".
- **Company-page enrichment (if time allows in the MVP):** one extra polite request per *new* company to its public DOU
  company page (description, size such as "50–200 specialists"). The LLM gets much more than a vacancy snippet.
- **Exclude recruiting and outstaffing agencies** in the pre-filter (keyword/name list in settings): they post on
  behalf of clients and add noise.

## 4. Workflow (n8n)

```
Schedule Trigger (daily 09:00) + Manual Trigger (demo)
  → Settings (one Set node: every tunable value, see below)
  → Fetch sources (RSS Read / HTTP Request)
  → Normalise (companyKey, company, title, link, city, publishedAt, snippet, source)
  → Keep only fresh items (e.g. last 3 days)
  → Keyword pre-filter (cheap, before any LLM call; drops agencies/outstaffing)
  → Group by companyKey (Aggregate / Code)
  → Signal score (Code node, deterministic)
  → Deduplicate against Airtable by companyKey:
      Status "not a fit" → skip entirely; "contacted" → only add new signals;
      known and scored recently → only add new signals; new → continue
  → (optional) Enrich from the public company page
  → LLM qualification per new company (JSON), capped by MAX_LLM_CALLS_PER_RUN
  → Validate the JSON (enums, ranges; invalid → needsReview)
  → Final score = wSignal·signalScore + wFit·fitScore
  → Upsert to Airtable: Companies first (to get record IDs), then Signals
  → Digest: the "Hot leads" Airtable view in the MVP; Telegram only after the MVP is sent
Error Trigger workflow → Airtable "Errors"
```

**Built to be changed live.** The interview will ask for a live change, so every tunable value lives in one place: the
first `Settings` node (or an Airtable `Settings` table if it proves simpler). It holds: keyword lists (include and
exclude), agency exclusion list, freshness window, score threshold, scoring weights, `MAX_LLM_CALLS_PER_RUN`, source
URLs. "Change the filter" or "add a source" = edit one field. This is a design decision to name in the Loom.

**Stable company key.** Names vary ("ТОВ Ромашка", "Romashka", "Romashka LLC"), so dedupe and upsert use `companyKey`:
the DOU company slug from `jobs.dou.ua/companies/<slug>/`; for a source without a slug, a normalised name (lower case,
legal forms and quotes removed).

**Two-part score.** `signalScore` (0–100) is computed by rules in a Code node: number of signals, weight of each role
type, recency. `fitScore` (0–100) comes from the LLM. `FinalScore = wSignal·signalScore + wFit·fitScore` (start with
0.4 / 0.6, weights in Settings). Cheaper, explainable, and tunable live.

**Feedback loop through `Status`.** The sales person's decision feeds back: "not a fit" companies are never scored
again, "contacted" ones only collect new signals.

LLM output (structured output, same idea as LeadTriage):
`fitScore` 0–100, `segment` (e-commerce, logistics, fintech, SaaS, retail, services, other), `manualProcesses`
(short list), `automationIdeas` (2–3 short items), `outreachAngle` (1–2 sentences, Ukrainian or English),
`confidence` 0–1, `reason` (≤ 200 chars).

LLM: Gemini free tier is acceptable here because the input is public company data (no personal data). Claude
optional behind a switch, as in LeadTriage. Model names and prices from env. A per-run cap on LLM calls
(`MAX_LLM_CALLS_PER_RUN`) so a big feed cannot burn the budget.

Prompt safety: vacancy text is untrusted input inside delimiters; output is only data; nothing is sent to anyone
automatically (no auto-outreach: a person decides whom to contact).

**Golden set (prompt regression test).** 10–15 real companies from the feeds, scored by the user by hand once
(`tests/golden/companies.json`: public company data + expected score band). A small tool runs the prompt on them and
compares after each prompt change. About 30 minutes; strong interview point.

## 5. Airtable

`docs/airtable-schema.md` + a schema script like LeadTriage's:
- `Companies`: CompanyKey (unique, upsert key), Name, CompanyUrl, Size, Segment, SignalScore, FitScore, FinalScore,
  Confidence, ManualProcesses, AutomationIdeas, OutreachAngle, Reason, SignalsCount, FirstSeen, LastSeen, ScoredAt,
  Status (new / contacted / not a fit), NeedsReview.
- `Signals`: Link (unique, upsert key), Company (link to Companies), CompanyKey (plain text, for debugging), Source,
  VacancyTitle, City, PublishedAt, Snippet.
- n8n note: a linked-record field needs the company's record ID, so Companies are upserted first and their IDs are
  passed to the Signals upsert.
- `Errors`: Workflow, Node, Message, ExecutionId, OccurredAt.
- Views (by hand): "Hot leads" (FinalScore ≥ 70, status new), "Needs review".

## 6. Security (public repo)

All rules of `F:\PROJECTS\CLAUDE.md`. Secrets only in `.env` and n8n credentials; `.env.example` with fake values;
exported workflows without credentials, `pinData` or real data beyond public company info; gitleaks in CI.

## 7. Phases (MVP today)

Time risk: the user builds the main workflow by hand, node by node, which is the slowest part. The safe MVP is one
source (DOU) and the Airtable "Hot leads" view as the digest. Time-box each phase.

0. Bootstrap from LeadTriage's patterns: folders, `CLAUDE.md`, compose, `.env.example`, CI, README skeleton.
1. Source research: exact feed URLs, terms, sample of real items saved to `docs/sources.md` (no secrets); the DOU
   audience check; company-page format and slug; `docs/icp.md` from Robomate's site.
2. Guided build, part 1 (user in the UI): triggers → Settings → fetch → normalise (with companyKey) → fresh filter →
   keyword/agency filter.
3. Airtable base and token (user, step by step), schema script; guided build part 2: group, signal score, dedupe with
   Status, upsert Companies then Signals.
4. LLM qualification + validation + final score (guided build part 3), cap on calls; golden set; optional enrichment.
5. Error workflow; Telegram digest only after the MVP is sent.
6. Export, README (story, diagram, decisions, ethics and limits, how to run, what production would add),
   screenshots by the user, `docs/loom-script.md`: a 4–5 minute outline in Ukrainian (problem → idea → live run →
   key decisions → limits → next steps), written as bullet points, not a script to read.

After the MVP is sent (only if asked): more sources, scoring by signal frequency over time, enrichment of company
size from public pages, a small web page with the leads.

## 8. Working with the user

- Explain every new node or concept in 1–2 sentences, mapped to what he knows (PHP/OpenCart, C#, FastAPI,
  LeadTriage).
- In the guided build, give one step at a time and wait for his result before the next.
- Never ask him to paste a key into the chat; use `tools/set-secret.ps1`.
- Keep the README honest: say what Claude Code built and what the user built.

## 9. Done means

- A manual run finds real companies from public feeds, scores them and shows them in the "Hot leads" view.
- Re-running does not create duplicates (keyed by companyKey and signal Link); failures land in `Errors`.
- A "not a fit" company is not scored again; changing a value in Settings changes the result without touching other
  nodes.
- The golden-set check runs and its result is in the README.
- The user can explain and change every node of the main workflow.
- Repo public, CI green, gitleaks clean; README and Loom outline ready.
