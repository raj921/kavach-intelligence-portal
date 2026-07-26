"""Prepare a real NCRB district-level training set for Catalyst QuickML."""

from __future__ import annotations

import csv
from collections import defaultdict
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "dstrIPC_1.csv"
OUTPUT = ROOT / "data" / "ncrb_next_year_crime_risk.csv"


def as_int(value: str) -> int:
    return int(value.strip() or 0)


with SOURCE.open(newline="", encoding="utf-8-sig") as source_file:
    records = list(csv.DictReader(source_file))

by_district: dict[tuple[str, str], list[dict[str, str]]] = defaultdict(list)
for record in records:
    district = record["DISTRICT"].strip().upper()
    if "TOTAL" in district or district.startswith("RAILWAYS") or district == "CID":
        continue
    by_district[(record["STATE/UT"], record["DISTRICT"])].append(record)

examples = []
for district_records in by_district.values():
    district_records.sort(key=lambda row: as_int(row["YEAR"]))
    for current, following in zip(district_records, district_records[1:]):
        if as_int(following["YEAR"]) == as_int(current["YEAR"]) + 1:
            examples.append((current, as_int(following["TOTAL IPC CRIMES"])))

targets = sorted(target for _, target in examples)
low_cutoff = targets[len(targets) // 3]
high_cutoff = targets[(2 * len(targets)) // 3]

feature_columns = [
    "STATE/UT", "DISTRICT", "YEAR", "MURDER", "ATTEMPT TO MURDER", "RAPE",
    "KIDNAPPING & ABDUCTION", "ROBBERY", "BURGLARY", "THEFT", "RIOTS",
    "CHEATING", "HURT/GREVIOUS HURT", "OTHER IPC CRIMES", "TOTAL IPC CRIMES",
]

OUTPUT.parent.mkdir(exist_ok=True)
with OUTPUT.open("w", newline="", encoding="utf-8") as output_file:
    writer = csv.DictWriter(output_file, fieldnames=[
        "state", "district", "year", "murder", "attempt_to_murder", "rape",
        "kidnapping_abduction", "robbery", "burglary", "theft", "riots", "cheating",
        "hurt_grievous_hurt", "other_ipc_crimes", "total_ipc_crimes",
        "next_year_risk_tier",
    ])
    writer.writeheader()
    for current, next_year_total in examples:
        tier = "High" if next_year_total >= high_cutoff else "Medium" if next_year_total >= low_cutoff else "Low"
        writer.writerow({
            "state": current[feature_columns[0]],
            "district": current[feature_columns[1]],
            "year": current[feature_columns[2]],
            "murder": current[feature_columns[3]],
            "attempt_to_murder": current[feature_columns[4]],
            "rape": current[feature_columns[5]],
            "kidnapping_abduction": current[feature_columns[6]],
            "robbery": current[feature_columns[7]],
            "burglary": current[feature_columns[8]],
            "theft": current[feature_columns[9]],
            "riots": current[feature_columns[10]],
            "cheating": current[feature_columns[11]],
            "hurt_grievous_hurt": current[feature_columns[12]],
            "other_ipc_crimes": current[feature_columns[13]],
            "total_ipc_crimes": current[feature_columns[14]],
            "next_year_risk_tier": tier,
        })

assert examples and low_cutoff < high_cutoff
print(f"Wrote {len(examples)} records to {OUTPUT.relative_to(ROOT)}")
