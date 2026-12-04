// Prints n8n credentials as JSON for `n8n import:credentials`, built from the init container's environment.
// n8n encrypts `data` with N8N_ENCRYPTION_KEY on import. The ids are fixed, so the workflow JSON in git can refer
// to them without holding any value.
"use strict";

function required(name) {
  const value = process.env[name];
  if (!value) {
    console.error(`LeadScout init: ${name} is not set in .env`);
    process.exit(1);
  }
  return value;
}

const credentials = [
  {
    // Always created, so a fresh clone imports without an Airtable account; a placeholder token gets a 401.
    id: "lsAirtable000001",
    name: "LeadScout Airtable token",
    type: "airtableTokenApi",
    data: { accessToken: process.env.AIRTABLE_TOKEN || "not-set" },
  },
  {
    // With LLM_MODE=mock the Gemini node never runs; a placeholder key gets a 4xx, handled like any LLM failure.
    id: "lsGeminiKey00001",
    name: "LeadScout Gemini key",
    type: "httpHeaderAuth",
    data: { name: "x-goog-api-key", value: process.env.GEMINI_API_KEY || "not-set" },
  },
  {
    // Protects the test-only webhook of the "Qualify company" sub-workflow (tools/golden_check.py).
    id: "lsGoldenToken001",
    name: "LeadScout golden webhook token",
    type: "httpHeaderAuth",
    data: { name: "X-Golden-Token", value: required("GOLDEN_WEBHOOK_TOKEN") },
  },
];

process.stdout.write(JSON.stringify(credentials));
