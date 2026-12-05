// Node "Signal rows" — Code, Run Once for All Items (after the Airtable upsert "Save companies").
// One item per vacancy for the Signals table, linked to its company's Airtable record id.
const recordIds = new Map(
  $input.all().map((i) => [i.json.fields?.CompanyKey ?? i.json.CompanyKey, i.json.id]),
);
const rows = [];
for (const { json: c } of $('Decide what to score').all()) {
  const recordId = recordIds.get(c.companyKey);
  for (const v of c.signals) {
    rows.push({
      json: {
        Link: v.link,
        Title: v.title,
        Company: recordId ? [recordId] : [],
        CompanyKey: v.companyKey,
        Source: v.source,
        City: v.city,
        PublishedAt: v.publishedAt,
        RoleWeight: v.roleWeight,
        Snippet: v.snippet,
      },
    });
  }
}
return rows;
