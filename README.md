# LeadScout

**Finds companies that need AI automation, from the vacancies they post.**

A company that hires customer-support operators, order-processing managers or data-entry staff has manual, repetitive
processes worth automating. Every morning LeadScout reads public job boards, groups vacancies by company, scores each
company (deterministic rules + an LLM) and keeps a short list in Airtable for a sales person, with a suggested angle
for the first message. Nobody is contacted automatically: a person decides.

> Work in progress: test task for Robomate (AI Automation Developer). See [docs/plan.md](docs/plan.md).

## How it works

_Diagram and node walkthrough come with the workflow (phases 2–4)._

## Run it

```
cp .env.example .env            # then set secrets: powershell -File tools\set-secret.ps1 GEMINI_API_KEY
docker compose run --rm n8n-init   # import credentials and workflows (run while n8n is stopped)
docker compose up -d               # n8n at http://localhost:5679
```

## Design decisions

_See [docs/plan.md](docs/plan.md) and [docs/decisions.md](docs/decisions.md) (filled during the build)._

## Ethics and limits

Only public, company-level data, read from DOU's RSS feeds (no HTML crawling); no personal data, no LinkedIn, polite
fetching. Commercial use would need DOU's consent or a licensed source. Details: [docs/sources.md](docs/sources.md),
[docs/decisions.md](docs/decisions.md) (D2).

## Who built what

The main n8n workflow was built by hand in the n8n UI by the author, node by node. Claude Code built the frame:
repository, Docker setup, credential import, tooling, docs and the prompt draft.
