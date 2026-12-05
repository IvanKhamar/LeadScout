// Node "Score signal" — Code, Run Once for Each Item (after "Not excluded").
// Gives one vacancy its points: role weight from Settings × recency (1.0 today, 0.5 at the end of the window).
// roleWeights are checked in order (30 first), so a title gets the highest weight it matches.
const s = $('Settings').first().json;
const title = $json.title.toLowerCase();
const rule = s.roleWeights.find((r) => r.words.some((w) => title.includes(w)));
const roleWeight = rule ? rule.weight : s.defaultRoleWeight;
const ageDays = Math.max(0, (Date.now() - new Date($json.publishedAt).getTime()) / 86400000);
const recency = Math.max(0.5, 1 - (0.5 * ageDays) / s.freshnessDays);
return { json: { ...$json, roleWeight, points: Math.round(roleWeight * recency * 10) / 10 } };
