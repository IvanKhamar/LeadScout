"""Prompt regression check: sends the golden companies to the "Qualify company" sub-workflow and compares the
model's fitScore with the human score.

    uv run python tools/golden_check.py            # print the table
    uv run python tools/golden_check.py --write    # also save it to docs/golden-result.md

n8n must be running with the "Qualify company" workflow published (its test-only webhook is protected by the
X-Golden-Token header; the token comes from .env and is never printed). The prompt exists only in n8n, so this
checks the real thing. Exit code 1 when fewer than `passRate` of the companies are within `tolerance`.
"""

import argparse
import json
import sys
from dataclasses import dataclass
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent.parent
GOLDEN = ROOT / "tests" / "golden" / "golden-set.json"
RESULT = ROOT / "docs" / "golden-result.md"
WEBHOOK = "http://localhost:5679/webhook/leadscout-golden"


@dataclass
class Row:
    company: str
    expected: int
    got: int | None
    issues: str

    def within(self, tolerance: int) -> bool:
        return self.got is not None and abs(self.got - self.expected) <= tolerance


def read_env(path: Path) -> dict[str, str]:
    values = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            key, value = line.split("=", 1)
            values[key.strip()] = value.strip()
    return values


def summarize(rows: list[Row], tolerance: int) -> dict:
    scored = [r for r in rows if r.got is not None]
    within = sum(r.within(tolerance) for r in rows)
    mae = sum(abs(r.got - r.expected) for r in scored) / len(scored) if scored else None
    return {"total": len(rows), "within": within, "failed_calls": len(rows) - len(scored), "mae": mae}


def table(rows: list[Row], tolerance: int, model: str) -> str:
    s = summarize(rows, tolerance)
    mae = f"{s['mae']:.1f}" if s["mae"] is not None else "n/a"
    lines = [
        f"Model: `{model}` · within ±{tolerance}: **{s['within']}/{s['total']}** · mean absolute error: **{mae}**",
        "",
        "| Company | Human | Model | Diff | |",
        "|---|---|---|---|---|",
    ]
    for r in rows:
        got = "—" if r.got is None else str(r.got)
        diff = "—" if r.got is None else f"{r.got - r.expected:+d}"
        mark = "ok" if r.within(tolerance) else (r.issues or "off")
        lines.append(f"| {r.company} | {r.expected} | {got} | {diff} | {mark} |")
    return "\n".join(lines)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--write", action="store_true", help=f"save the table to {RESULT.relative_to(ROOT)}")
    args = parser.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")  # company names in Cyrillic on a Windows console

    golden = json.loads(GOLDEN.read_text(encoding="utf-8"))
    token = read_env(ROOT / ".env").get("GOLDEN_WEBHOOK_TOKEN", "")
    if not token:
        sys.exit("Set GOLDEN_WEBHOOK_TOKEN in .env first.")

    rows, model = [], "unknown"
    with httpx.Client(headers={"X-Golden-Token": token}, timeout=90) as client:
        for c in golden["companies"]:
            body = {k: c[k] for k in ("companyKey", "company", "roles", "signalCount", "context")}
            try:
                response = client.post(WEBHOOK, json=body)
            except httpx.HTTPError as error:
                sys.exit(f"Cannot reach n8n at {WEBHOOK}: {type(error).__name__}. Is it running?")
            if response.status_code == 404:
                sys.exit("Webhook not found: publish the 'Qualify company' workflow in n8n first.")
            if response.status_code in (401, 403):
                sys.exit("Webhook refused the token: re-run the n8n init after changing GOLDEN_WEBHOOK_TOKEN.")
            answer = response.json() if response.is_success else {}
            model = answer.get("model", model)
            issues = answer.get("issues") or ("" if response.is_success else f"HTTP {response.status_code}")
            rows.append(Row(c["company"], c["expected"], answer.get("fitScore"), issues))
            print(f"{c['company']}: human {c['expected']}, model {answer.get('fitScore')}", flush=True)

    result = table(rows, golden["tolerance"], model)
    print("\n" + result)
    if args.write:
        RESULT.write_text("# Golden-set result\n\n" + result + "\n", encoding="utf-8", newline="\n")
        print(f"\nsaved {RESULT.relative_to(ROOT)}")

    s = summarize(rows, golden["tolerance"])
    if s["within"] < golden["passRate"] * s["total"]:
        sys.exit(f"FAIL: only {s['within']}/{s['total']} within ±{golden['tolerance']}")


if __name__ == "__main__":
    main()
