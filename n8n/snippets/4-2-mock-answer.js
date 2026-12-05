// Node "Mock answer" — Code, Run Once for Each Item (the LLM_MODE=mock branch).
// A rule-based stand-in for the LLM, so the whole workflow runs without a key and without cost.
// Not a scoring method: real runs use Gemini.
const roles = String($json.roles).toLowerCase();
const words = ['логіст', 'logist', 'закупів', 'procurement', 'бухгалтер', 'accountant', 'документ', 'диспетчер',
  'dispatcher', 'billing', 'платеж', 'payment', 'митн', 'customs', 'склад', 'warehouse', 'зед'];
const hits = words.filter((w) => roles.includes(w)).length;
const fitScore = Math.min(95, 30 + hits * 15 + Math.min(20, ((Number($json.signalCount) || 1) - 1) * 10));
return {
  json: {
    mock: {
      fitScore,
      industry: 'unknown',
      size: 'unknown',
      process: `Mock: repetitive work behind ${String($json.roles).split('\n')[0]}.`,
      angle: 'Mock: a pilot on one process takes a few weeks.',
      reasoning: `Mock: ${hits} repetitive-role words, ${$json.signalCount ?? 1} vacancies.`,
    },
  },
};
