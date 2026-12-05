// Node "Companies to score" — Code, Run Once for All Items (after "Save signals").
// The LLM call cap: only companies that need scoring, highest signal score first, at most maxLlmCalls.
const s = $('Settings').first().json;
return $('Decide what to score').all()
  .filter((i) => i.json.needsScoring)
  .sort((a, b) => b.json.signalScore - a.json.signalScore)
  .slice(0, s.maxLlmCalls)
  .map((i) => ({
    json: {
      companyKey: i.json.companyKey,
      company: i.json.company,
      signalCount: i.json.signalCount,
      signalScore: i.json.signalScore,
      roles: i.json.roles,
      context: i.json.context,
    },
  }));
