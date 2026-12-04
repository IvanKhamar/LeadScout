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
