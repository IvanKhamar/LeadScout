// Node "Decide what to score" — Code, Run Once for All Items (after the Airtable node "Known companies").
// The Status feedback loop: what the sales person set in Airtable decides what happens to each company.
//   "not a fit"  -> dropped, never saved or scored again
//   "contacted"  -> new vacancies are saved, but no LLM call
//   scored less than rescoreAfterDays ago -> no LLM call; FinalScore uses the stored FitScore
const s = $('Settings').first().json;
// Airtable node 2.2+ returns { id, createdTime, fields: {...} }; older versions return the fields flat.
const known = new Map(
  $('Known companies').all()
    .map((i) => i.json.fields ?? i.json)
    .filter((f) => f.CompanyKey) // an empty table gives one empty item ("Always Output Data")
    .map((f) => [f.CompanyKey, f]),
);
const dayMs = 86400000;
const out = [];
for (const { json: c } of $('Group by company').all()) {
  const k = known.get(c.companyKey) ?? {};
  if (k.Status === 'not a fit') continue;
  const recentlyScored = Boolean(k.ScoredAt) && Date.now() - new Date(k.ScoredAt).getTime() < s.rescoreAfterDays * dayMs;
  const fitScore = typeof k.FitScore === 'number' ? k.FitScore : null;
  out.push({
    json: {
      ...c,
      status: k.Status ?? '',
      needsScoring: k.Status !== 'contacted' && !recentlyScored,
      fitScore,
      finalScore: fitScore === null ? null : Math.round(s.weights.signal * c.signalScore + s.weights.fit * fitScore),
    },
  });
}
return out;
