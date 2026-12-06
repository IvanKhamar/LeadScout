# LeadScout

**Finds companies that need AI automation, from the vacancies they post.**

A company that hires logistics dispatchers, procurement specialists, accountants or support operators has manual,
repetitive processes worth automating, and it is about to pay for them with new salaries. Every morning LeadScout reads
public job boards, groups vacancies by company, scores each company (deterministic rules + an LLM) and keeps a short
list in Airtable for a sales person, with the process to automate and a suggested first sentence. Nobody is contacted
automatically: a person decides.

> Test task for Robomate (AI Automation Developer, stage 2). The scoring follows Robomate's own published cases
> ([docs/icp.md](docs/icp.md)): "a company is about to hire several people for a repetitive process: a robot is
> cheaper and faster".

## How it works

```mermaid
flowchart LR
    T[Schedule 09:00<br/>or manual] --> S[Settings<br/>all tunable values]
    S --> F[7 DOU RSS feeds<br/>User-Agent, 3 s pause]
    F --> N[Normalise<br/>companyKey = DOU slug]
    N --> X[Fresh 7 days<br/>+ exclusions with reason]
    X --> G[Score signal<br/>group by company]
    G --> K{Status in Airtable}
    K -- not a fit --> D[dropped]
    K -- new / due --> L[Qualify company<br/>Gemini, validated]
    K -- contacted / recent --> A
    L --> A[(Airtable<br/>Companies + Signals)]
    E[Error workflow] -.-> R[(Errors)]
```

1. **Collect.** 7 DOU job-board RSS feeds (Support, Finance, Procurement, Assistant, Logistics, Office Manager, HR),
   one request each, with a User-Agent that names this repository. Only RSS, no HTML crawling (see Ethics).
2. **Normalise.** Company key = the DOU company slug, so "Romashka" and "ТОВ Ромашка" cannot become two leads; link
   without UTM; e-mails and phone numbers removed from the text.
3. **Filter, with reasons.** Last 7 days only. Exclusions (recruitment agencies, military units, anonymous employers,
   engineering roles) are *marked* with the rule that matched before they are dropped, so the lists are easy to tune.
   Ukrainian milTech companies are kept: they are real businesses (decision D7).
4. **Signal score (rules, 0–100).** Each vacancy: role weight from Settings (30 for repetitive document / order / data
   roles, 20 for support, assistants, recruiting, 10 otherwise) × recency (1.0 today → 0.5 at 7 days). Summed per
   company, capped at 100.
5. **Feedback loop.** The sales person's `Status` in Airtable decides what happens next run: `not a fit` is never
   scored again, `contacted` only collects new vacancies, recently scored companies are not sent to the LLM again.
6. **Fit score (LLM, 0–100).** A sub-workflow sends the company, its vacancy titles and the "About the company"
   text to Gemini with Robomate's ICP and cases. JSON schema output; vacancy text inside delimiters as untrusted data;
   every answer validated (invalid → `NeedsReview`, never a guessed score); a cap on LLM calls per run.
7. **Final score.** `0.4 × signal + 0.6 × fit` (weights in Settings). Airtable view *Today's leads*: score ≥ 50,
   Status not `contacted` or `not a fit`.

Every tunable value (feeds, keywords, weights, window, threshold, call cap) lives in the first **Settings** node, so a
change is one field.

## What it looks like

The sales person's list (Airtable view *Today's leads*, 2026-12-06):

![Today's leads in Airtable](docs/screenshots/airtable-leads.png)

One lead: the vacancies behind it, the process to automate, the first sentence for outreach and why it scored so:

![One company record](docs/screenshots/airtable-record.png)

The main workflow after a run (item counts on the arrows: 175 vacancies → 118 fresh → 98 kept → 81 companies → 20
sent to the LLM) and the "Qualify company" sub-workflow:

![LeadScout main in n8n](docs/screenshots/main-workflow.png)

![Qualify company sub-workflow](docs/screenshots/qualify-company.png)

## Quality check: the golden set

15 real companies from DOU, scored by hand ([tests/golden/golden-set.json](tests/golden/golden-set.json)).
`tools/golden_check.py` sends them to the real n8n prompt and compares: a prompt change that makes scores worse is
visible before it reaches the sales list.

**Result** (`gemini-3.5-flash-lite`, [docs/golden-result.md](docs/golden-result.md)): about **11 of 15 within ±15**, mean
absolute error **10–13** (runs vary by one company, even at temperature 0). Before tuning: 9 of 15, error 17.3. The
tuning fixed two real mistakes: the model judged role seniority instead of the process behind it, and it treated a
charity that supplies the army as a military unit. The remaining misses are single-role companies where the model is
stricter than the human (a bank's document-system support, an EdTech document-flow role). The check fails below 70%,
so a prompt change that makes scoring worse is caught.

## Run it

Needs Docker and [uv](https://docs.astral.sh/uv/).

```
cp .env.example .env                                   # then put random values in place of the change-me ones
powershell -ExecutionPolicy Bypass -File tools\set-secret.ps1 AIRTABLE_TOKEN   # and AIRTABLE_BASE_ID, GEMINI_API_KEY (input is hidden)
uv run python tools/airtable_setup.py                  # Companies, Signals, Errors tables
docker compose run --rm n8n-init                       # import credentials and workflows (n8n stopped)
docker compose up -d                                   # n8n at http://localhost:5679
```

`LLM_MODE=mock` runs everything without an LLM key or cost. Tests: `uv run pytest` (Python tools, workflow export
rules, and the JavaScript of every Code node via Node.js).

## Design decisions

The short list; reasons and alternatives in [docs/decisions.md](docs/decisions.md) and [docs/plan.md](docs/plan.md).

- **Vacancies as the signal**: public, company-level, fresh, and they say which process hurts.
- **DOU RSS only**: the interface DOU publishes for automated reading; robota.ua blocks bots; no LinkedIn.
- **Rules + LLM, two-part score**: rules are cheap, explainable and stable; the LLM judges industry and fit, where
  keywords fail. Each part is visible in Airtable.
- **The LLM's output is data**: validated, capped, never triggers an action.
- **Status feedback loop**: the sales person's decisions shape the next run; no wasted LLM calls.
- **Airtable as the UI**: a sales person needs a sortable list with notes, not a new app.

## Ethics and limits

- Only public, company-level data from DOU's RSS feeds; no HTML crawling, no personal data (e-mails and phones are
  removed), no LinkedIn; polite fetching (7 requests a day, identified User-Agent).
- DOU's rules forbid automated collection without consent and license content CC BY-NC-SA: this is a non-commercial
  demo. **Commercial use would need DOU's consent or a licensed data source** ([decision D2](docs/decisions.md)).
- DOU is IT-skewed: many leads are tech companies. Production would add non-IT sources through official APIs.
- No automatic outreach: the list is for a person.

## In production I would add

Non-IT sources via official APIs; company size from a registry (e.g. YouControl / Opendatabot API); scoring by signal
frequency over weeks; a Telegram digest of the top leads; per-run cost reporting; the golden check in CI against a
recorded model response.

## Who built what

The main n8n workflow (**LeadScout main** and the **Qualify company** sub-workflow) was built by hand in the n8n UI by
the author, node by node. Claude Code built the frame: repository, Docker setup, credential import, Airtable schema
script, tests, the error workflow, the prompt draft and the Code-node snippets the author pasted and reviewed, docs.
