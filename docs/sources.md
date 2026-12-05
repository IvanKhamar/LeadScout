# Sources

Checked 2026-12-04 with a client that identifies itself (`LeadScout/0.1 (portfolio research; +repo URL)`), one
request every 2–3 seconds. Decisions and their reasons: [decisions.md](decisions.md).

## Source A — DOU jobs RSS (used)

**Feed URL:** `https://jobs.dou.ua/vacancies/feeds/?category=<Category>` (URL-encode the value, e.g.
`Office%20Manager`). A `search=<text>` parameter also works. Every feed returns the **latest 25 items**, no paging.

**Categories used** (closest to repetitive manual work), with what one fetch returned on 2026-12-04:

| Category | Items from the last 7 days (of 25) | Typical roles |
|---|---|---|
| `Support` | 24 | customer support specialist, L1/L2 support, billing manager |
| `Finance` | 24 | accountant, reporting specialist, payments control |
| `Procurement` | 22 | procurement specialist, supplier manager, tenders |
| `Assistant` | 11 | operations assistant, administrative specialist |
| `Logistics` | 8 | logistics coordinator, dispatcher, customs assistant, warehouse |
| `Office Manager` | 7 | office / administrative manager |
| `HR` | not sampled | recruiter, sourcer (Robomate has an HR case) |

Busy feeds (Support, Finance, Procurement) fill 25 items in under a week, so the workflow runs **daily** and the
freshness window is **7 days**: each run sees every item at least once. 7 feeds = 7 requests per run.

**Not used: keyword search.** `search=оператор` returned 25 items, almost all military vacancies (drone, EW and
communications operators in army brigades). Keyword search on a general word brings noise; categories are cleaner.

### Item format

```xml
<item>
  <title>Junior Customer Support Specialist в Boovatech, до&amp;nbsp;$700, Київ, віддалено</title>
  <link>https://jobs.dou.ua/companies/boovatech/vacancies/123456/?utm_source=jobsrss</link>
  <description>(the whole vacancy as escaped HTML, median ~5 KB, often starting with "About <company>")</description>
  <pubDate>Fri, 04 Dec 2026 12:51:43 +0200</pubDate>
</item>
```

Normalise rules (phase 2):

- `companyKey` = the slug from the link: `/companies/<slug>/vacancies/<id>/`. Stable, unique, no name matching.
- `company` = the title part after the **last** `" в "` and before the first `", "`; `title` = the part before it.
  The rest of the title is salary and locations (`city`). Decode entities twice: the feed escapes `&nbsp;` as
  `&amp;nbsp;`.
- `link` = the link without `?utm_source=...` (the upsert key for Signals).
- `publishedAt` = `pubDate` as ISO 8601.
- `snippet` = description with tags stripped, **e-mails and phone numbers removed** (vacancies sometimes name a
  recruiter), first 300 characters for Airtable; up to ~1500 characters go to the LLM. The description usually starts
  with an "About the company" paragraph, which is the company context the LLM needs.

### Audience check

DOU is an IT job board, but these categories are not only IT companies. Public examples from the 2026-12-04 feeds:

| Company (public) | Vacancy | Category |
|---|---|---|
| BTRY.ENERGY (battery manufacturer) | Логіст-диспетчер; Менеджер ЗЕД | Logistics, Procurement |
| UTEC Group | Морський логіст | Logistics |
| MAKEUP (e-commerce) | Commercial Specialist (Procurement) | Procurement |
| Ajax Systems (manufacturer) | Deputy Chief Accountant | Finance |
| Bank Pivdenny | Technical Support L2 (document management) | Support |
| The Kyiv Independent (media) | Newsroom Assistant | Assistant |
| Boovatech | Junior Customer Support Specialist | Support |
| Paybis (fintech) | Senior IT Technical Support Specialist | Support |

So the mix includes manufacturing, logistics, e-commerce, banking and media: real automation candidates, not only
software houses. Still IT-skewed overall; the README says so.

### Noise found (goes into the exclusion lists in Settings)

- **Military units** (brigades, regiments, ZSU): many vacancies, not clients. Words: `бригад`, `ОМБр`, `полк`,
  `батальйон`, `ЗСУ`, `військов`; titles with `військова служба`, `мобіліз`. MilTech companies are kept (D7).
- **Recruitment agencies** posting for clients: `Recruitment`, `Recruiting`, `рекрут`, `кадров`, `hunt`, `хант`, `staffing`,
  `outstaff`.
- **Anonymous employers** (`NDA`, `NDA (Miltech)`): no company to contact.
- **Engineering support roles** (L3, DevOps, "Support Engineer"): the company already has engineers; low weight.

### Terms and robots.txt

- `jobs.dou.ua/robots.txt`: for `User-agent: *` only a few AJAX and login paths are disallowed; feeds and company
  pages are not disallowed. No crawl delay given.
- **DOU rules** (`https://dou.ua/legal/`): users agree to access the site only through the user interface and not to
  collect its information with automated software **without the administration's consent**. Published works are
  licensed CC BY-NC-SA (non-commercial).
- RSS is the machine-readable interface DOU itself publishes for subscription, so LeadScout reads **only the RSS
  feeds**, like a feed reader, and does **not** crawl HTML pages. See decision D2 for what this means and its limits.

### Company pages (not used, on purpose)

`https://jobs.dou.ua/companies/<slug>/` has a description (`og:description`) and a size (`81...200 спеціалістів`).
It would be useful enrichment, but fetching HTML pages is the automated collection the rules forbid. The company
paragraph inside the RSS description gives the LLM enough context instead.

## Source B — robota.ua (not used)

`robota.ua` answers **403** to any non-browser client, even for `robots.txt` and its terms pages: bot protection.
Getting around it would break the polite-fetching rule, so it is skipped. A production version would use an
official partner API or a licensed data feed.

## Not used, on purpose

LinkedIn (its terms forbid scraping), HTML scraping of any site, personal data of any kind.
