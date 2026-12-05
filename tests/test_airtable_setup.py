"""The Airtable schema as code: the fields the workflow writes must exist, and links must resolve."""

from tools.airtable_setup import STATUSES, TABLES, resolve


def names(table: str) -> list[str]:
    return [f[0] if isinstance(f, tuple) else f["name"] for f in TABLES[table]]


def test_primary_fields_are_the_upsert_keys():
    assert names("Companies")[0] == "CompanyKey"
    assert names("Signals")[0] == "Link"


def test_companies_hold_the_two_part_score_and_the_feedback_loop():
    for field in ("SignalScore", "FitScore", "FinalScore", "Status", "ScoredAt", "NeedsReview"):
        assert field in names("Companies")
    assert "not a fit" in STATUSES and "contacted" in STATUSES


def test_no_field_name_is_used_twice():
    for table in TABLES:
        assert len(names(table)) == len(set(names(table)))


def test_link_fields_resolve_to_table_ids():
    fields = resolve(TABLES["Signals"], {"Companies": "tblFAKE00000000"})
    company = next(f for f in fields if f["name"] == "Company")
    assert company["type"] == "multipleRecordLinks"
    assert company["options"]["linkedTableId"] == "tblFAKE00000000"


def test_linked_tables_are_created_first():
    order = list(TABLES)
    for table, fields in TABLES.items():
        for field in fields:
            if isinstance(field, tuple):
                assert order.index(field[1]) < order.index(table)
