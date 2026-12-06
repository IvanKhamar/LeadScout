# Decisions

Each entry: what was decided, why, and what would change in production. Plan-level decisions are in
[plan.md](plan.md); the research behind these is in [sources.md](sources.md).

## D1. Source: DOU jobs RSS, 7 categories (2026-12-04)

**Decision.** Read the DOU RSS feeds of 7 categories: Support, Finance, Procurement, Assistant, Logistics,
Office Manager, HR. No keyword search.
**Why.** Feeds are structured (title, link with the company slug, date, full vacancy text), stable and light: 7
requests a day. The categories map to Robomate's cases (finance, logistics, HR, document work). The keyword search
for "оператор" returned mostly military vacancies, so categories plus an exclusion list are cleaner.
**Production.** More sources (non-IT boards through official APIs or licensed feeds), so the list is less IT-skewed.

## D2. Only RSS, no HTML crawling; DOU's terms (2026-12-04)

**Decision.** LeadScout reads only the RSS feeds DOU publishes for subscription, like a feed reader: one request per
feed per day, with a User-Agent that names the project and links to this repository. It does **not** fetch
vacancy or company HTML pages, so the planned company-page enrichment is dropped. It stores only public company-level
data and a 300-character snippet with e-mails and phone numbers removed, plus the link back to DOU.
**Why.** DOU's rules ask users not to collect site information with automated software without the administration's
consent, and license content as CC BY-NC-SA (non-commercial). RSS is the interface DOU offers for automated reading,
and this is a non-commercial portfolio demo, so reading feeds is the most defensible option. Crawling HTML pages is
not.
**Limit, said openly.** Commercial use for a sales team would need DOU's written consent or a licensed data source.
The README says this.

## D3. Source B (robota.ua) skipped (2026-12-04)

**Decision.** Not used.
**Why.** It answers 403 to any non-browser client, even for `robots.txt`: bot protection. Getting around it would be
impolite and possibly against its terms.
**Production.** robota.ua's official partner API, if a commercial agreement allows it.

## D4. Company key = DOU slug (2026-12-04)

**Decision.** `companyKey` is the slug from `/companies/<slug>/` in the vacancy link; signals are keyed by the link
without UTM parameters.
**Why.** The slug is assigned by DOU, so "Romashka", "ТОВ Ромашка" and "Romashka LLC" cannot become three leads.
Re-runs update instead of duplicating.

## D5. Freshness window 7 days, daily run (2026-12-04)

**Decision.** Default freshness window 7 days (Settings), schedule daily at 09:00.
**Why.** Each feed shows only its latest 25 items; busy feeds (Support, Finance) fill that in under a week, quiet ones
(Logistics) cover about a month. 7 days with a daily run sees every new item; older items are already in Airtable.

## D6. ICP from Robomate's own cases (2026-12-04)

**Decision.** The ICP ([icp.md](icp.md)) and the prompt use only what Robomate publishes: RPA/AI automation, cases in
energy, finance, HR and logistics, the "hiring several people for a repetitive process" story.
**Why.** The demo then finds clients for Robomate itself, and the outreach angle can point to a real published case
instead of invented claims.

## D7. MilTech companies are leads, military units are not (2026-12-05)

**Decision.** Ukrainian defence-tech companies (drone makers, EW, robotics, their associations) stay in the list like
any other business. Vacancies from military units (brigades, battalions, ZSU structures) are excluded: by company
words (`бригад`, `батальйон`, `зсу`, `військ`…) and by title words that only appear in recruitment into service
(`військова служба`, `мобіліз`).
**Why.** A milTech company is a fast-growing private business that hires buyers, logisticians and accountants and can
sign a pilot in weeks: a real lead. A military unit on DOU recruits people into service; its money and procurement go
through the state, so a sales person would waste time on it. The plain title word `військов` was rejected because it
would also drop milTech jobs such as "закупівля запчастин для військової техніки".
**First run (2026-12-05).** 175 items → 116 fresh (7 days) → 99 kept, 20 excluded: 11 engineering roles, 6 recruitment
agencies (incl. "Джоб Хант", caught by `хант`), 2 military units, 1 anonymous (NDA). Changing the policy is one field
in Settings.

## D8. The LLM's answer is data, checked and capped (2026-12-05)

**Decision.** The prompt (in the "Qualify company" sub-workflow, `n8n/snippets/4-1-build-prompt.js`) gives Gemini
Robomate's ICP and published cases, puts the vacancy text inside `<vacancy_text>` delimiters (copies of the delimiter
inside it are removed) and asks for JSON by schema. A Code node validates every answer: a missing or out-of-range
field, a non-JSON answer or a failed call gives `NeedsReview` with the reason, an empty FinalScore and an empty
ScoredAt (so the next run tries again). At most `maxLlmCalls` companies per run, highest signal score first.
**Why.** Vacancy text is written by strangers; the model's text never triggers an action, and a guessed score would
be worse than no score. The cap keeps cost and rate limits predictable.

## D9. Golden set: real companies, our own paraphrase (2026-12-05)

**Decision.** 15 companies seen on DOU on 2026-12-05, from clear fits to clear misfits, with a human fitScore
(`tests/golden/golden-set.json`). The context is a short paraphrase in our own words, not the vacancy text.
**Why.** A prompt change should be checked against fixed cases before it changes the sales list. Paraphrasing keeps
DOU's CC BY-NC-SA content out of the public repository (D2). The first scores are Claude Code's draft; the author
checks and corrects them before they count.

## D10. Status empty means "new"; the workflow never writes Status (2026-12-05)

**Decision.** `Companies.Status` has `to contact`, `contacted`, `not a fit`; empty means new. The upsert maps fields
explicitly and never includes Status.
**Why.** Airtable's API cannot set a default value, and a daily run must never overwrite a sales person's decision.

**D9 update, 2026-12-06: first measurement.** Prompt v1: 9/15 within ±15, MAE 17.3 (too strict on single roles,
a charity scored as a military unit, empty angles). Prompt v2 (a scoring guide by process, not seniority; support
organisations are not military units; angle always from 30): 10–12/15 run to run, MAE 10–13, no NeedsReview.
Gemini varies between runs even at temperature 0, so the pass bar is 70% (just under the measured level): a
regression gate, not a quality claim. The 80% in the first draft was set before any measurement.
