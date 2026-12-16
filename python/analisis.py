#!/usr/bin/env python3
"""Analisis laporan transaksi SIPARKIR hasil ekspor CSV (mendukung mode CLI & --json)."""
import csv
import json
import sys
from collections import Counter
from pathlib import Path


def analyze_rows(rows):
    status = Counter((r.get("Status") or "Tidak diketahui") for r in rows)
    area = Counter((r.get("Area") or "Tidak diketahui") for r in rows)
    kind = Counter((r.get("Jenis") or "Tidak diketahui") for r in rows)

    total_fee = 0
    for r in rows:
        raw_fee = (r.get("Tarif") or r.get("Fee") or "0").strip()
        digits = "".join(ch for ch in raw_fee if ch.isdigit())
        if digits:
            total_fee += int(digits)

    return {
        "ok": True,
        "engine": "python",
        "total_transactions": len(rows),
        "active_count": status.get("Di Dalam", 0),
        "completed_count": status.get("Sudah Keluar", 0),
        "total_revenue": total_fee,
        "status_counts": dict(status),
        "area_counts": dict(area.most_common()),
        "kind_counts": dict(kind),
    }


def main():
    args = [a for a in sys.argv[1:] if a != "--json"]
    as_json = "--json" in sys.argv[1:]

    if not args:
        msg = "Cara pakai: python analisis.py laporan-siparkir.csv [--json]"
        if as_json:
            print(json.dumps({"ok": False, "error": msg}))
        else:
            print(msg)
        return

    path = Path(args[0])
    if not path.exists():
        msg = f"File tidak ditemukan: {path}"
        if as_json:
            print(json.dumps({"ok": False, "error": msg}))
        else:
            print(msg)
        return

    with path.open(encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))

    result = analyze_rows(rows)
    if as_json:
        print(json.dumps(result, ensure_ascii=False))
        return

    print("=== ANALISIS SIPARKIR ===")
    print(f"Total transaksi : {result['total_transactions']}")
    print(f"Sedang di dalam : {result['active_count']}")
    print(f"Sudah keluar    : {result['completed_count']}")
    print(f"Total tarif     : Rp {result['total_revenue']:,}".replace(",", "."))
    print("Status transaksi:")
    for k, v in result["status_counts"].items():
        print(f"  - {k}: {v}")
    print("Transaksi per area:")
    for k, v in result["area_counts"].items():
        print(f"  - {k}: {v}")
    print("Catatan: analisis mengikuti data CSV yang diekspor dari website.")


if __name__ == "__main__":
    main()
