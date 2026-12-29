#!/usr/bin/env python3
"""Build the dashboard's browser-ready data file from data/dataset.xlsx."""

from __future__ import annotations

import json
import re
import sys
import unicodedata
import xml.etree.ElementTree as ET
from decimal import Decimal, InvalidOperation
from pathlib import Path
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]
WORKBOOK = ROOT / "data" / "dataset.xlsx"
OUTPUT = ROOT / "data" / "report-data.json"
BROWSER_OUTPUT = ROOT / "data" / "report-data.js"

MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
DOC_REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
PKG_REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships"
NS = {"m": MAIN_NS, "p": PKG_REL_NS}

MONTHS = {
    "01": "فروردین", "02": "اردیبهشت", "03": "خرداد", "04": "تیر",
    "05": "مرداد", "06": "شهریور", "07": "مهر", "08": "آبان",
    "09": "آذر", "10": "دی", "11": "بهمن", "12": "اسفند",
}
DIGITS = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")

CATEGORY_SPECS = [
    ("ads", "تبلیغات", "تبلیغات", "ads", True),
    ("incentive", "مشوق ثبت نام", "مشوق ثبت‌نام", "incentive", True),
    ("appInfra", "اپ و زیرساخت", "اپ و زیرساخت", "infra", False),
    ("awards", "جوایز", "جوایز", "awards", True),
    ("sms", "پیامک", "پیامک", "sms", True),
    ("ussd", "سایر (USSD)", "سایر (USSD)", "ussd", True),
    ("callCenter", "مرکز تماس", "مرکز تماس", "callcenter", True),
]
CAPEX_MATCHES = ("power cable server", "ماژول 10", "patch cord")


def column_index(cell_ref: str) -> int:
    letters = re.match(r"[A-Z]+", cell_ref.upper())
    if not letters:
        raise ValueError(f"Invalid cell reference: {cell_ref}")
    value = 0
    for char in letters.group(0):
        value = value * 26 + ord(char) - ord("A") + 1
    return value - 1


def read_workbook(path: Path) -> dict[str, list[list[object | None]]]:
    with ZipFile(path) as archive:
        workbook = ET.fromstring(archive.read("xl/workbook.xml"))
        relationships = ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
        targets = {item.attrib["Id"]: item.attrib["Target"] for item in relationships.findall("p:Relationship", NS)}
        shared_strings: list[str] = []
        if "xl/sharedStrings.xml" in archive.namelist():
            shared_root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
            shared_strings = ["".join(node.text or "" for node in item.iter(f"{{{MAIN_NS}}}t")) for item in shared_root.findall("m:si", NS)]

        result: dict[str, list[list[object | None]]] = {}
        sheet_list = workbook.find("m:sheets", NS)
        for sheet in list(sheet_list) if sheet_list is not None else []:
            target = targets[sheet.attrib[f"{{{DOC_REL_NS}}}id"]].lstrip("/")
            sheet_path = target if target.startswith("xl/") else f"xl/{target}"
            root = ET.fromstring(archive.read(sheet_path))
            rows: list[list[object | None]] = []
            for row in root.findall(".//m:sheetData/m:row", NS):
                values: list[object | None] = []
                for cell in row.findall("m:c", NS):
                    index = column_index(cell.attrib["r"])
                    while len(values) <= index:
                        values.append(None)
                    kind = cell.attrib.get("t")
                    value_node = cell.find("m:v", NS)
                    value: object | None = value_node.text if value_node is not None else None
                    if kind == "s" and value is not None:
                        value = shared_strings[int(value)]
                    elif kind == "inlineStr":
                        inline = cell.find("m:is", NS)
                        value = "".join(node.text or "" for node in inline.iter(f"{{{MAIN_NS}}}t")) if inline is not None else ""
                    elif value is not None and kind not in ("str", "e", "b"):
                        try:
                            number = Decimal(str(value))
                            value = int(number) if number == number.to_integral_value() else number
                        except InvalidOperation:
                            pass
                    values[index] = value
                rows.append(values)
            result[sheet.attrib["name"]] = rows
        return result


def records(rows: list[list[object | None]]) -> list[dict[str, object | None]]:
    if not rows:
        return []
    header_index = next((index for index, row in enumerate(rows) if any(isinstance(value, str) and value.strip() for value in row)), None)
    if header_index is None:
        return []
    headers = [str(value).strip() if value is not None else "" for value in rows[header_index]]
    output = []
    for row in rows[header_index + 1 :]:
        item = {header: row[index] if index < len(row) else None for index, header in enumerate(headers) if header}
        if any(value is not None and str(value).strip() for value in item.values()):
            output.append(item)
    return output


def amount(value: object | None) -> Decimal:
    if value is None or value == "":
        return Decimal(0)
    return Decimal(str(value))


def label_for(date_value: str) -> str:
    year, month, day = date_value.split("-")
    return f"{str(int(day)).translate(DIGITS)} {MONTHS[month]}"


def money_toman(value: Decimal) -> int | float:
    """Convert source rial values into toman for the intermediate report."""
    toman = value / Decimal(10)
    return int(toman) if toman == toman.to_integral_value() else float(toman)


def normalized_text(value: object) -> str:
    text = unicodedata.normalize("NFKC", str(value)).casefold()
    return text.translate(str.maketrans({"ي": "ی", "ك": "ک", "ۀ": "ه"}))


def main() -> None:
    if not WORKBOOK.exists():
        raise FileNotFoundError(f"Dataset workbook not found: {WORKBOOK}")
    sheets = read_workbook(WORKBOOK)
    if "categorical-table" not in sheets:
        raise ValueError("Worksheet 'categorical-table' was not found in dataset.xlsx")

    source_rows = records(sheets["categorical-table"])
    if not source_rows:
        raise ValueError("Worksheet 'categorical-table' has no data rows")
    user_rows = records(sheets.get("acc-user", []))
    users_by_date: dict[str, int] = {}
    for row in user_rows:
        date_value = row.get("تاریخ")
        users_value = row.get("تعداد کاربر جذب شده")
        if date_value and users_value is not None:
            date_key = str(date_value)
            users_by_date[date_key] = users_by_date.get(date_key, 0) + int(amount(users_value))

    data_dates = []
    for row in source_rows:
        if not row.get("تاریخ"):
            continue
        date_key = str(row["تاریخ"])
        if any(amount(row.get(source_name)) for _, source_name, _, _, _ in CATEGORY_SPECS) or date_key in users_by_date:
            data_dates.append(date_key)
    if not data_dates:
        raise ValueError("No dated cost or user data was found in dataset.xlsx")
    report_date = max(data_dates)

    selected_rows = sorted(
        (row for row in source_rows if row.get("تاریخ") and str(row["تاریخ"]) <= report_date),
        key=lambda row: str(row["تاریخ"]),
    )
    categories = []
    for key, source_name, name, color, acquisition in CATEGORY_SPECS:
        if any(amount(row.get(source_name)) for row in selected_rows):
            categories.append({"key": key, "source": source_name, "name": name, "color": color, "acquisition": acquisition})

    daily = []
    category_totals_raw = {category["key"]: Decimal(0) for category in categories}
    total_cost_raw = Decimal(0)
    for row in selected_rows:
        raw_costs = {category["key"]: amount(row.get(category["source"])) for category in categories}
        costs = {key: money_toman(value) for key, value in raw_costs.items()}
        total = sum(raw_costs.values(), Decimal(0))
        for key, value in raw_costs.items():
            category_totals_raw[key] += value
        total_cost_raw += total
        day_total = money_toman(total)
        daily.append({
            "date": str(row["تاریخ"]),
            "label": label_for(str(row["تاریخ"])),
            "costs": costs,
            "costShares": {key: round(float(value / total * 100), 6) if total else 0 for key, value in raw_costs.items()},
            "total": day_total,
            "acquisitionCost": money_toman(sum((raw_costs[category["key"]] for category in categories if category["acquisition"]), Decimal(0))),
            "users": users_by_date.get(str(row["تاریخ"]), 0),
        })

    cumulative_acquisition_cost = Decimal(0)
    cumulative_users = 0
    for day in daily:
        cumulative_acquisition_cost += Decimal(str(day["acquisitionCost"]))
        cumulative_users += day["users"]
        day["cumulativeAcquisitionCost"] = int(cumulative_acquisition_cost) if cumulative_acquisition_cost == cumulative_acquisition_cost.to_integral_value() else float(cumulative_acquisition_cost)
        day["cumulativeUsers"] = cumulative_users
        day["cumulativeCacToman"] = round(float(cumulative_acquisition_cost / cumulative_users), 6) if cumulative_users else None

    category_totals = {key: money_toman(value) for key, value in category_totals_raw.items()}
    total_cost = total_cost_raw
    total_users = sum(day["users"] for day in daily)
    total_cost_toman = money_toman(total_cost)
    category_shares = {key: round(float(value / total_cost * 100), 6) if total_cost else 0 for key, value in category_totals_raw.items()}
    acquisition_cost = sum(
        (category_totals_raw[category["key"]] for category in categories if category["acquisition"]),
        Decimal(0),
    )
    cac_toman = (acquisition_cost / Decimal(10) / Decimal(total_users)) if total_users else Decimal(0)

    detail_rows = records(sheets.get("app-infra-cost", []))
    app_infra_detail = sum((amount(row.get("هزینه نهایی")) for row in detail_rows if row.get("تاریخ") is None or str(row.get("تاریخ")) <= report_date), Decimal(0))
    server_rows = records(sheets.get("server-cost", []))
    capex_rows = [
        row for row in server_rows
        if any(normalized_text(pattern) in normalized_text(row.get("شرح کالا یا خدمات", "")) for pattern in CAPEX_MATCHES)
        and (row.get("تاریخ") is None or str(row.get("تاریخ")) <= report_date)
    ]
    capex = sum((amount(row.get("هزینه نهایی")) for row in capex_rows), Decimal(0))
    unclassified_development = app_infra_detail
    max_day = max((Decimal(str(day["total"])) for day in daily), default=Decimal(0))
    chart_max_toman = max(5_000_000_000, int((max_day / Decimal(5_000_000_000)).to_integral_value(rounding="ROUND_CEILING")) * 5_000_000_000)
    users_max = max(10_000, int((Decimal(total_users) / Decimal(10_000)).to_integral_value(rounding="ROUND_CEILING")) * 10_000)

    payload = {
        "currencyUnit": "toman",
        "reportDate": report_date,
        "reportDateLabel": f"{label_for(report_date)} {report_date[:4].translate(DIGITS)}",
        "categories": [{key: value for key, value in category.items() if key != "source"} for category in categories],
        "daily": daily,
        "summary": {
            "categoryTotals": category_totals,
            "categoryShares": category_shares,
            "totalCost": total_cost_toman,
            "totalUsers": total_users,
            "acquisitionCost": money_toman(acquisition_cost),
            "cacToman": round(float(cac_toman), 6),
            "chartMax": chart_max_toman,
            "usersMax": users_max,
        },
        "accounting": {
            "opex": money_toman(max(Decimal(0), total_cost - unclassified_development - capex)),
            "capex": money_toman(capex),
            "unclassifiedDevelopment": money_toman(unclassified_development),
        },
    }
    serialized = json.dumps(payload, ensure_ascii=False, indent=2)
    OUTPUT.write_text(serialized + "\n", encoding="utf-8")
    BROWSER_OUTPUT.write_text(f"window.RASMESH_REPORT_DATA = {serialized};\n", encoding="utf-8")
    print(f"Wrote {OUTPUT.relative_to(ROOT)} and {BROWSER_OUTPUT.relative_to(ROOT)} for {report_date} ({len(daily)} days)")


if __name__ == "__main__":
    try:
        main()
    except (KeyError, OSError, ValueError, InvalidOperation) as error:
        print(f"build_report: {error}", file=sys.stderr)
        raise SystemExit(1)
