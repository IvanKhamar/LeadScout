// Node "Group by company" — Code, Run Once for All Items.
// One item per company: its vacancies, the signal score and the text the LLM will read.
// signalScore = min(100, sum of points); the same vacancy listed in two categories counts once.
const groups = new Map();
for (const { json: v } of $input.all()) {
  if (!groups.has(v.companyKey)) groups.set(v.companyKey, new Map());
  groups.get(v.companyKey).set(v.link, v); // keyed by link: duplicates collapse
}
return [...groups].map(([companyKey, byLink]) => {
  const list = [...byLink.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)); // newest first
  return {
    json: {
      companyKey,
      company: list[0].company,
      douUrl: `https://jobs.dou.ua/companies/${companyKey}/`,
      signalCount: list.length,
      signalScore: Math.min(100, Math.round(list.reduce((sum, v) => sum + v.points, 0))),
      roles: list.map((v) => v.title).join('\n'),
      lastSeen: list[0].publishedAt,
      context: list[0].text, // the vacancy text usually opens with "About the company"
      signals: list,
    },
  };
});
