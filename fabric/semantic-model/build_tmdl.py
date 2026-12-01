"""Generate the ShelfWatch Direct Lake semantic model as PBIP/TMDL.

Run:  python -I build_tmdl.py <workspaceId> <lakehouseId>
Writes ShelfWatch.SemanticModel/ next to this script. Deploy with ../deploy/fabric_sm.py.
"""
import json, os, sys

WS, LH = sys.argv[1], sys.argv[2]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ShelfWatch.SemanticModel")
EXPR = "DirectLake - RetailPriceLH"
T = "\t"


def q(name):
    return f"'{name}'" if any(c in name for c in " .=:'-%()") or name[0].isdigit() else name


def col(name, src, dtype, hidden=False, desc=None, fmt=None, summarize="none", cat=None, sort=None, key=False):
    return dict(name=name, src=src, dtype=dtype, hidden=hidden, desc=desc, fmt=fmt, summarize=summarize, cat=cat, sort=sort, key=key)


def meas(name, expr, fmt, desc, folder=None, hidden=False):
    return dict(name=name, expr=expr, fmt=fmt, desc=desc, folder=folder, hidden=hidden)


def pw(base):
    return (f"VAR _wi = MAX ( 'Week'[Week Index] )\nRETURN\n    CALCULATE ( [{base}], REMOVEFILTERS ( 'Week' ), 'Week'[Week Index] = _wi - 1 )")


TABLES = {}

TABLES["Product"] = dict(
    entity="dim_product",
    desc="One row per product per retailer (latest attributes). Brand is normalised; IKI brand is derived from the product name. Category is a standard English category mapped from each retailer's own category path.",
    measures=[meas("Products", "COUNTROWS ( 'Product' )", "#,##0", "Number of distinct retailer products (all time).", "Product")],
    columns=[
        col("Product SK", "product_sk", "int64", hidden=True, key=True, fmt="0"),
        col("Product Key", "product_key", "string", hidden=True, desc="Retailer key | retailer product id."),
        col("Retailer Key", "retailer_key", "string", hidden=True),
        col("Product ID", "product_id", "string", desc="Retailer's own product id (Rimi ids are shared between LV and LT)."),
        col("Product", "product_name", "string", desc="Product name as shown in the e-shop."),
        col("Brand", "brand", "string", desc="Normalised brand (upper case, no diacritics)."),
        col("Private Label", "is_private_label", "boolean", desc="Retailer own brand (RIMI, IKI, MAXIMA …)."),
        col("Manufacturer", "manufacturer", "string"),
        col("Origin Country", "origin_country", "string", cat="Country"),
        col("Category", "category", "string", desc="Standard category across retailers (Chocolate, Candy & sweets, …)."),
        col("Native Category L1", "category_native_l1", "string", desc="Retailer's own category path, level 1."),
        col("Native Category L2", "category_native_l2", "string"),
        col("Native Category L3", "category_native_l3", "string"),
        col("Product URL", "product_url", "string", cat="WebUrl"),
        col("Image URL", "image_url", "string", cat="ImageUrl"),
        col("Net Weight", "net_weight_text", "string"),
        col("Size g", "size_g", "decimal", hidden=True, fmt="#,##0"),
        col("Last Seen Week", "last_seen_week", "dateTime", fmt="yyyy-mm-dd"),
    ],
)

TABLES["Retailer"] = dict(
    entity="dim_retailer",
    desc="Monitored e-shops: Rimi LV/LT, Barbora LV/LT, IKI LT.",
    measures=[],
    columns=[
        col("Retailer Key", "retailer_key", "string", hidden=True, key=True),
        col("Retailer", "retailer", "string", sort="Retailer Sort"),
        col("Chain", "chain", "string"),
        col("Country Code", "country_code", "string"),
        col("Country", "country", "string", cat="Country"),
        col("Retailer Sort", "retailer_sort", "int64", hidden=True, fmt="0"),
    ],
)

TABLES["Week"] = dict(
    entity="dim_week",
    desc="Scrape weeks (ISO week, Monday). One row per week with data; Week Index counts scraped weeks only.",
    measures=[],
    columns=[
        col("Week Start", "week_start", "dateTime", key=True, fmt="yyyy-mm-dd"),
        col("Week End", "week_end", "dateTime", fmt="yyyy-mm-dd"),
        col("Week Label", "week_label", "string", sort="Week Index"),
        col("ISO Week", "iso_week", "int64", fmt="0"),
        col("ISO Year", "iso_year", "int64", fmt="0"),
        col("Week Index", "week_index", "int64", fmt="0", desc="1 = first scraped week."),
        col("Weeks Ago", "weeks_ago", "int64", fmt="0", desc="0 = latest scraped week."),
        col("Is Latest", "is_latest", "boolean"),
    ],
)

SHELF_M = [
    meas("Listed SKUs", "COUNTROWS ( 'Shelf' )", "#,##0", "Products listed in the e-shop in the selected week(s). Use with one week selected.", "Assortment"),
    meas("Promo SKUs", "CALCULATE ( COUNTROWS ( 'Shelf' ), 'Shelf'[Is Promo] = TRUE () )", "#,##0", "Listed products with a promotion (any type).", "Promotion"),
    meas("Promo Share %", "DIVIDE ( [Promo SKUs], [Listed SKUs] )", "0.0%", "Share of listed products on promotion.", "Promotion"),
    meas("OOS SKUs", "CALCULATE ( COUNTROWS ( 'Shelf' ), 'Shelf'[In Stock] = FALSE () )", "#,##0", "Listed products shown as out of stock. IKI lists in-stock products only.", "Availability"),
    meas("OOS Rate %", "DIVIDE ( [OOS SKUs], [Listed SKUs] )", "0.0%", "Out-of-stock products / listed products.", "Availability"),
    meas("Avg Discount Depth %", "AVERAGE ( 'Shelf'[Discount Pct] )", "0.0%", "Average of (1 − promo price / regular price) over promoted products with a promo price.", "Promotion"),
    meas("Avg Shelf Price", "AVERAGE ( 'Shelf'[Regular Price] )", "€#,##0.00", "Average regular shelf price.", "Price"),
    meas("Avg Effective Price", "AVERAGE ( 'Shelf'[Effective Price] )", "€#,##0.00", "Average price paid: promo price when on promotion, else regular.", "Price"),
    meas("Avg Regular Price per kg", "AVERAGE ( 'Shelf'[Regular Price per kg] )", "€#,##0.00", "Average regular price per kg or litre (retailer comparative unit price).", "Price"),
    meas("Avg Effective Price per kg", "AVERAGE ( 'Shelf'[Effective Price per kg] )", "€#,##0.00", "Average effective price per kg or litre.", "Price"),
    meas("Category Listed SKUs", "CALCULATE ( [Listed SKUs], REMOVEFILTERS ( 'Product' ), VALUES ( 'Product'[Category] ) )", "#,##0", "Listed products of all brands in the same category(ies).", "Category"),
    meas("Category Promo SKUs", "CALCULATE ( [Promo SKUs], REMOVEFILTERS ( 'Product' ), VALUES ( 'Product'[Category] ) )", "#,##0", "Promoted products of all brands in the same category(ies).", "Category"),
    meas("Category Promo Share %", "DIVIDE ( [Category Promo SKUs], [Category Listed SKUs] )", "0.0%", "Promo share of the whole category.", "Category"),
    meas("Category Avg Regular Price per kg", "CALCULATE ( [Avg Regular Price per kg], REMOVEFILTERS ( 'Product' ), VALUES ( 'Product'[Category] ) )", "€#,##0.00", "Average regular price per kg of all brands in the category.", "Category"),
    meas("Category Avg Discount Depth %", "CALCULATE ( [Avg Discount Depth %], REMOVEFILTERS ( 'Product' ), VALUES ( 'Product'[Category] ) )", "0.0%", "Average discount depth of all brands in the category.", "Category"),
    meas("Category OOS Rate %", "CALCULATE ( [OOS Rate %], REMOVEFILTERS ( 'Product' ), VALUES ( 'Product'[Category] ) )", "0.0%", "Out-of-stock rate of the whole category.", "Category"),
    meas("Share of Assortment %", "DIVIDE ( [Listed SKUs], [Category Listed SKUs] )", "0.0%", "Brand's share of the category's listed products.", "Assortment"),
    meas("Promo Share of Voice %", "DIVIDE ( [Promo SKUs], [Category Promo SKUs] )", "0.0%", "Brand's share of all promoted products in the category.", "Promotion"),
    meas("Price Index vs Category", "DIVIDE ( [Avg Regular Price per kg], [Category Avg Regular Price per kg] ) * 100", "0", "Brand regular €/kg ÷ category regular €/kg × 100 (100 = category average).", "Price"),
    meas("New Listings", "CALCULATE ( COUNTROWS ( 'Shelf' ), 'Shelf'[Is New Listing] = TRUE () )", "#,##0", "Products listed this week that were not listed in the retailer's previous scraped week.", "Assortment"),
    meas("Promo Starts", "CALCULATE ( COUNTROWS ( 'Shelf' ), 'Shelf'[Promo Started] = TRUE () )", "#,##0", "Products that went on promotion this week.", "Promotion"),
    meas("Promo Ends", "CALCULATE ( COUNTROWS ( 'Shelf' ), 'Shelf'[Promo Ended] = TRUE () )", "#,##0", "Products whose promotion ended this week.", "Promotion"),
    meas("Price Increases", "CALCULATE ( COUNTROWS ( 'Shelf' ), 'Shelf'[Regular Price Change %] > 0 )", "#,##0", "Products with a higher regular price than in the previous scraped week.", "Price"),
    meas("Price Decreases", "CALCULATE ( COUNTROWS ( 'Shelf' ), 'Shelf'[Regular Price Change %] < 0 )", "#,##0", "Products with a lower regular price than in the previous scraped week.", "Price"),
    meas("Shelf Price", "MAX ( 'Shelf'[Regular Price] )", "€#,##0.00", "Regular price of a single product (use at product grain).", "Product"),
    meas("Promo Price Now", "MAX ( 'Shelf'[Promo Price] )", "€#,##0.00", "Promotion price of a single product (blank when not on promotion).", "Product"),
    meas("Previous Shelf Price", "MAX ( 'Shelf'[Previous Regular Price] )", "€#,##0.00", "Regular price in the previous scraped week (product grain).", "Product"),
    meas("Effective Price Now", "MAX ( 'Shelf'[Effective Price] )", "€#,##0.00", "Price paid this week: promo price when on promotion, else regular (product grain).", "Product"),
    meas("Previous Effective Price", "MAX ( 'Shelf'[Previous Effective Price Value] )", "€#,##0.00", "Effective price in the previous scraped week (product grain).", "Product"),
    meas("Effective Price Change", "DIVIDE ( [Effective Price Now], [Previous Effective Price] ) - 1", "+0.0%;-0.0%;0.0%", "Change of the price paid vs previous week (promo start/end or regular change), product grain.", "Product"),
    meas("Regular Price Change", "MAX ( 'Shelf'[Regular Price Change %] )", "+0.0%;-0.0%;0.0%", "Regular price change vs previous week (product grain).", "Product"),
    meas("Price per kg", "MAX ( 'Shelf'[Regular Price per kg] )", "€#,##0.00", "Regular price per kg of a single product.", "Product"),
    meas("Lowest Price 30d", "MIN ( 'Shelf'[Lowest Effective Price 30d] )", "€#,##0.00", "Lowest effective price over the last 30 days (Omnibus reference).", "Product"),
    meas("Promo Weeks Last 12", "MAX ( 'Shelf'[Promo Weeks 12] )", "0", "Number of the product's last 12 scraped weeks with a promotion.", "Product"),
    meas("Listed SKUs PW", pw("Listed SKUs"), "#,##0", "Listed SKUs in the previous scraped week.", "Previous week"),
    meas("Promo Share % PW", pw("Promo Share %"), "0.0%", "Promo share in the previous scraped week.", "Previous week"),
    meas("Share of Assortment % PW", pw("Share of Assortment %"), "0.0%", "Share of assortment in the previous scraped week.", "Previous week"),
    meas("Avg Discount Depth % PW", pw("Avg Discount Depth %"), "0.0%", "Average discount depth in the previous scraped week.", "Previous week"),
    meas("Price Index vs Category PW", pw("Price Index vs Category"), "0", "Price index in the previous scraped week.", "Previous week"),
    meas("OOS Rate % PW", pw("OOS Rate %"), "0.0%", "Out-of-stock rate in the previous scraped week.", "Previous week"),
    meas("Promo Share of Voice % PW", pw("Promo Share of Voice %"), "0.0%", "Promo share of voice in the previous scraped week.", "Previous week"),
    meas("Category Promo Share % PW", pw("Category Promo Share %"), "0.0%", "Category promo share in the previous scraped week.", "Previous week"),
]

TABLES["Shelf"] = dict(
    entity="fact_shelf",
    desc="Weekly shelf snapshot: one row per product, retailer and week (latest scrape of the week).",
    measures=SHELF_M,
    columns=[
        col("Product SK", "product_sk", "int64", hidden=True, fmt="0"),
        col("Retailer Key", "retailer_key", "string", hidden=True),
        col("Week Start", "week_start", "dateTime", hidden=True, fmt="yyyy-mm-dd"),
        col("Regular Price", "shelf_price", "decimal", hidden=True, fmt="€#,##0.00"),
        col("Promo Price", "promo_price", "decimal", hidden=True, fmt="€#,##0.00"),
        col("Effective Price", "effective_price", "decimal", hidden=True, fmt="€#,##0.00"),
        col("Discount Pct", "discount_pct", "decimal", hidden=True, fmt="0.0%"),
        col("Regular Price per kg", "unit_price_regular", "decimal", hidden=True, fmt="€#,##0.00"),
        col("Effective Price per kg", "unit_price_effective", "decimal", hidden=True, fmt="€#,##0.00"),
        col("Previous Regular Price", "prev_shelf_price", "decimal", hidden=True, fmt="€#,##0.00"),
        col("Previous Effective Price Value", "prev_effective_price", "decimal", hidden=True, fmt="€#,##0.00"),
        col("Regular Price Change %", "regular_price_change_pct", "decimal", hidden=True, fmt="0.0%"),
        col("Lowest Effective Price 30d", "lowest_price_30d", "decimal", hidden=True, fmt="€#,##0.00"),
        col("Promo Weeks 12", "promo_weeks_last12", "int64", hidden=True, fmt="0"),
        col("Is Promo", "is_promo", "boolean", desc="Product is on any promotion this week."),
        col("Promo Type", "promo_type", "string", desc="Loyalty card, Standard discount or Multi-buy."),
        col("Promo Label", "promo_label", "string", desc="Retailer's promotion text."),
        col("In Stock", "in_stock", "boolean"),
        col("Is New Listing", "is_new_listing", "boolean"),
        col("Promo Started", "promo_started", "boolean"),
        col("Promo Ended", "promo_ended", "boolean"),
    ],
)

TABLES["Delisting"] = dict(
    entity="fact_delisting",
    desc="Products listed in a retailer's previous scraped week but missing in this week.",
    measures=[meas("Delistings", "COUNTROWS ( 'Delisting' )", "#,##0", "Products that disappeared from the e-shop this week.", "Assortment"),
              meas("Delisted Last Price", "MAX ( 'Delisting'[Last Regular Price] )", "€#,##0.00", "Last regular price before delisting (product grain).", "Assortment")],
    columns=[
        col("Product SK", "product_sk", "int64", hidden=True, fmt="0"),
        col("Retailer Key", "retailer_key", "string", hidden=True),
        col("Week Start", "week_start", "dateTime", hidden=True, fmt="yyyy-mm-dd"),
        col("Last Regular Price", "last_shelf_price", "decimal", hidden=True, fmt="€#,##0.00"),
    ],
)

TABLES["LV LT Price"] = dict(
    entity="fact_lvlt",
    desc="Rimi products sold in both Latvia and Lithuania (same Rimi product id), per week. Related to Product through the Latvian product.",
    measures=[
        meas("Shared SKUs", "COUNTROWS ( 'LV LT Price' )", "#,##0", "Rimi products listed in both countries.", "Cross-market"),
        meas("Avg LV Price Gap %", "AVERAGE ( 'LV LT Price'[Gap Pct] )", "+0.0%;-0.0%;0.0%", "Average of (LV regular price ÷ LT regular price − 1).", "Cross-market"),
        meas("LV Dearer SKUs", "CALCULATE ( COUNTROWS ( 'LV LT Price' ), 'LV LT Price'[Gap Flag] = \"LV dearer\" )", "#,##0", "Shared products more expensive in Latvia.", "Cross-market"),
        meas("LT Dearer SKUs", "CALCULATE ( COUNTROWS ( 'LV LT Price' ), 'LV LT Price'[Gap Flag] = \"LT dearer\" )", "#,##0", "Shared products more expensive in Lithuania.", "Cross-market"),
        meas("Same Price SKUs", "CALCULATE ( COUNTROWS ( 'LV LT Price' ), 'LV LT Price'[Gap Flag] = \"Same price\" )", "#,##0", "Shared products with the same price (±0.5%).", "Cross-market"),
        meas("LV Promo Share %", "DIVIDE ( CALCULATE ( COUNTROWS ( 'LV LT Price' ), 'LV LT Price'[LV Is Promo] = TRUE () ), [Shared SKUs] )", "0.0%", "Share of shared products on promotion in Latvia.", "Cross-market"),
        meas("LT Promo Share %", "DIVIDE ( CALCULATE ( COUNTROWS ( 'LV LT Price' ), 'LV LT Price'[LT Is Promo] = TRUE () ), [Shared SKUs] )", "0.0%", "Share of shared products on promotion in Lithuania.", "Cross-market"),
        meas("LV Price", "MAX ( 'LV LT Price'[LV Regular Price] )", "€#,##0.00", "Latvian regular price (product grain).", "Cross-market"),
        meas("LT Price", "MAX ( 'LV LT Price'[LT Regular Price] )", "€#,##0.00", "Lithuanian regular price (product grain).", "Cross-market"),
    ],
    columns=[
        col("Product SK LV", "product_sk_lv", "int64", hidden=True, fmt="0"),
        col("Product SK LT", "product_sk_lt", "int64", hidden=True, fmt="0"),
        col("Week Start", "week_start", "dateTime", hidden=True, fmt="yyyy-mm-dd"),
        col("LV Regular Price", "lv_shelf_price", "decimal", hidden=True, fmt="€#,##0.00"),
        col("LT Regular Price", "lt_shelf_price", "decimal", hidden=True, fmt="€#,##0.00"),
        col("LV Is Promo", "lv_is_promo", "boolean"),
        col("LT Is Promo", "lt_is_promo", "boolean"),
        col("Gap Pct", "gap_pct", "decimal", hidden=True, fmt="+0.0%;-0.0%;0.0%"),
        col("Gap Flag", "gap_flag", "string", desc="LV dearer, LT dearer or Same price."),
    ],
)

TABLES["Product Match"] = dict(
    entity="bridge_product_match",
    desc="Same product sold by different retailers in one country (matched on brand, pack size and product-name words). One Match ID per product group.",
    measures=[],
    columns=[
        col("Product SK", "product_sk", "int64", hidden=True, fmt="0"),
        col("Match ID", "match_id", "string"),
        col("Country Code", "country_code", "string"),
    ],
)

TABLES["Insight"] = dict(
    entity="fact_insight",
    desc="Weekly insights: rules detect the change, Fabric AI functions phrase title, text and suggested action. Brand/Category/Retailer Key are blank for wider-scope insights.",
    measures=[
        meas("Insights", "COUNTROWS ( 'Insight' )", "#,##0", "Number of insights.", "Insights"),
        meas("High Insights", "CALCULATE ( [Insights], 'Insight'[Severity] = \"High\" )", "#,##0", "Insights with High severity.", "Insights"),
    ],
    columns=[
        col("Insight ID", "insight_id", "string", hidden=True),
        col("Week Start", "week_start", "dateTime", hidden=True, fmt="yyyy-mm-dd"),
        col("Severity", "severity", "string", sort="Severity Rank"),
        col("Severity Rank", "severity_rank", "int64", hidden=True, fmt="0"),
        col("Insight Type", "insight_type", "string"),
        col("Scope Level", "scope_level", "string", desc="Category, Brand or Product."),
        col("Retailer Key", "retailer_key", "string"),
        col("Category", "category", "string"),
        col("Brand", "brand", "string"),
        col("Product SK", "product_sk", "int64", fmt="0"),
        col("Title", "title", "string"),
        col("Text", "text", "string"),
        col("Action", "action", "string"),
        col("Target Page", "target_page", "string"),
        col("Priority", "priority", "decimal", fmt="#,##0.0"),
        col("Generated By", "generated_by", "string", desc="ai or rules (fallback)."),
    ],
)

TABLES["Digest"] = dict(
    entity="fact_digest",
    desc="Weekly AI digest per brand (top brands by listed SKUs).",
    measures=[],
    columns=[
        col("Week Start", "week_start", "dateTime", hidden=True, fmt="yyyy-mm-dd"),
        col("Brand", "brand", "string"),
        col("Digest Text", "digest_text", "string"),
        col("High Count", "n_high", "int64", fmt="0"),
        col("Insight Count", "n_insights", "int64", fmt="0"),
        col("Generated By", "generated_by", "string"),
    ],
)

RELS = [
    ("Shelf", "Product SK", "Product", "Product SK"),
    ("Shelf", "Retailer Key", "Retailer", "Retailer Key"),
    ("Shelf", "Week Start", "Week", "Week Start"),
    ("Delisting", "Product SK", "Product", "Product SK"),
    ("Delisting", "Retailer Key", "Retailer", "Retailer Key"),
    ("Delisting", "Week Start", "Week", "Week Start"),
    ("LV LT Price", "Product SK LV", "Product", "Product SK"),
    ("LV LT Price", "Week Start", "Week", "Week Start"),
    ("Product Match", "Product SK", "Product", "Product SK"),
    ("Insight", "Week Start", "Week", "Week Start"),
    ("Digest", "Week Start", "Week", "Week Start"),
]


def desc_lines(d, ind):
    return "".join(f"{ind}/// {line}\n" for line in d.split("\n")) if d else ""


def table_tmdl(name, t):
    out = desc_lines(t["desc"], "") + f"table {q(name)}\n\n"
    for m in t["measures"]:
        out += desc_lines(m["desc"], T)
        if "\n" in m["expr"]:
            body = "\n".join(T * 3 + l for l in m["expr"].split("\n"))
            out += f"{T}measure {q(m['name'])} = ```\n{body}\n{T*3}```\n"
        else:
            out += f"{T}measure {q(m['name'])} = {m['expr']}\n"
        out += f"{T*2}formatString: {m['fmt']}\n"
        if m["folder"]:
            out += f"{T*2}displayFolder: {m['folder']}\n"
        if m["hidden"]:
            out += f"{T*2}isHidden\n"
        out += "\n"
    for c in t["columns"]:
        out += desc_lines(c["desc"], T)
        out += f"{T}column {q(c['name'])}\n{T*2}dataType: {c['dtype']}\n"
        if c["key"]:
            out += f"{T*2}isKey\n"
        if c["hidden"]:
            out += f"{T*2}isHidden\n"
        if c["fmt"]:
            out += f"{T*2}formatString: {c['fmt']}\n"
        out += f"{T*2}summarizeBy: {c['summarize']}\n"
        if c["cat"]:
            out += f"{T*2}dataCategory: {c['cat']}\n"
        if c["sort"]:
            out += f"{T*2}sortByColumn: {q(c['sort'])}\n"
        out += f"{T*2}sourceColumn: {c['src']}\n\n"
    out += f"{T}partition {q(name)} = entity\n{T*2}mode: directLake\n{T*2}source\n{T*3}entityName: {t['entity']}\n{T*3}schemaName: sw\n{T*3}expressionSource: '{EXPR}'\n"
    return out


def write(path, text):
    full = os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)


write("definition.pbism", json.dumps({"$schema": "https://developer.microsoft.com/json-schemas/fabric/item/semanticModel/definitionProperties/1.0.0/schema.json", "version": "4.2", "settings": {}}, indent=2))
write("definition/database.tmdl", f"database ShelfWatch\n{T}compatibilityLevel: 1604\n{T}compatibilityMode: powerBI\n{T}language: 1033\n")
model = (f"/// ShelfWatch Baltics — weekly e-grocery shelf monitoring for producers and distributors.\nmodel Model\n{T}culture: en-US\n{T}defaultPowerBIDataSourceVersion: powerBI_V3\n"
         f"{T}discourageImplicitMeasures\n{T}sourceQueryCulture: en-US\n\n")
model += "".join(f"ref table {q(n)}\n" for n in TABLES)
write("definition/model.tmdl", model)
write("definition/expressions.tmdl",
      f"expression '{EXPR}' =\n{T*3}let\n{T*4}Source = AzureStorage.DataLake(\"https://onelake.dfs.fabric.microsoft.com/{WS}/{LH}\", [HierarchicalNavigation=true])\n{T*3}in\n{T*4}Source\n")
rel = ""
for ft, fc, tt, tc in RELS:
    rel += f"relationship '{ft} {fc} to {tt}'\n{T}fromColumn: {q(ft)}.{q(fc)}\n{T}toColumn: {q(tt)}.{q(tc)}\n\n"
write("definition/relationships.tmdl", rel)
for n, t in TABLES.items():
    write(f"definition/tables/{n}.tmdl", table_tmdl(n, t))
print("written", ROOT)
