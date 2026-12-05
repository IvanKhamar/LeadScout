// Node "Final score" — Code, Run Once for Each Item (main workflow, after "Qualify company").
// FinalScore = wSignal × SignalScore + wFit × FitScore (weights in Settings). An answer that failed validation
// keeps FinalScore empty and ScoredAt empty, so the next run tries that company again.
const s = $('Settings').first().json;
const ok = $json.fitScore !== null && !$json.needsReview;
return {
  json: {
    CompanyKey: $json.companyKey,
    FitScore: $json.fitScore,
    FinalScore: ok ? Math.round(s.weights.signal * $json.signalScore + s.weights.fit * $json.fitScore) : null,
    Industry: $json.industry,
    Size: $json.size,
    Process: $json.process,
    Angle: $json.angle,
    Reasoning: $json.reasoning,
    NeedsReview: $json.needsReview,
    Issues: $json.issues,
    ScoredAt: ok ? new Date().toISOString() : null,
    Model: $json.model,
  },
};
