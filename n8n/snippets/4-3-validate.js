// Node "Validate answer" — Code, Run Once for Each Item (after the Gemini call or "Mock answer").
// Turns the model's answer into checked fields. Anything wrong -> needsReview with the reason; never a crash and
// never a guessed score. The answer is only data: nothing is sent or decided because of its text.
const input = $('Build prompt').item.json;
const issues = [];
let answer = null;

if ($json.mock) {
  answer = $json.mock;
} else if ($json.error) {
  issues.push('LLM call failed: ' + String($json.error.message ?? $json.error).slice(0, 200));
} else {
  const raw = ($json.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
  try {
    answer = JSON.parse(raw);
  } catch {
    issues.push('answer is not JSON');
  }
}

const str = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
let fitScore = null;
if (answer) {
  if (Number.isInteger(answer.fitScore) && answer.fitScore >= 0 && answer.fitScore <= 100) fitScore = answer.fitScore;
  else issues.push('fitScore missing or not 0-100');
  // A company that is not a client (fitScore under 30) may have no outreach angle.
  const required = fitScore !== null && fitScore < 30 ? ['process', 'reasoning'] : ['process', 'angle', 'reasoning'];
  for (const field of required) if (!str(answer[field], 600)) issues.push(field + ' missing');
}

const usage = $json.usageMetadata ?? {};
return {
  json: {
    companyKey: input.companyKey,
    company: input.company,
    signalScore: input.signalScore ?? 0,
    fitScore,
    industry: str(answer?.industry, 100) ?? 'unknown',
    size: str(answer?.size, 100) ?? 'unknown',
    process: str(answer?.process, 600),
    angle: str(answer?.angle, 600),
    reasoning: str(answer?.reasoning, 600),
    needsReview: issues.length > 0,
    issues: issues.join('; '),
    model: $json.mock ? 'mock' : ($json.modelVersion ?? $env.GEMINI_MODEL),
    inputTokens: usage.promptTokenCount ?? 0,
    outputTokens: usage.candidatesTokenCount ?? 0,
  },
};
