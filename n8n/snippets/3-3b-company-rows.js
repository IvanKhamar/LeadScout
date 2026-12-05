// Node "Company rows" — Code, Run Once for Each Item (after "Decide what to score").
// Exactly the Airtable fields of one company, so "Save companies" can use Map Automatically.
// Status is never written: it belongs to the sales person (decision D10).
return {
  json: {
    CompanyKey: $json.companyKey,
    Company: $json.company,
    DouUrl: $json.douUrl,
    SignalScore: $json.signalScore,
    SignalCount: $json.signalCount,
    Roles: $json.roles,
    LastSeen: $json.lastSeen,
    FinalScore: $json.finalScore,
  },
};
