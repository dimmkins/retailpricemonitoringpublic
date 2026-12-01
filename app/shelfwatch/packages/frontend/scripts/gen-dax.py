"""Writes the ShelfWatch DAX query templates to src/queries/shelf/*.dax.

Placeholders (filled by src/queries/shelf/index.ts at runtime, and by
scripts/validate-dax.mjs with demo defaults for validation):
  @@WEEK@@ DATE(..)   @@RKEYS@@ {"RIMI_LV",..}   @@CAT@@ "Chocolate"   @@MINE@@ "LAIMA"
  @@SET@@ {"LAIMA",..}   @@SK@@ 123   @@CATCOND@@ boolean DAX expression on 'Insight'
"""
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "queries", "shelf")
os.makedirs(OUT, exist_ok=True)

V_WEEK = "  VAR _week = TREATAS({@@WEEK@@}, 'Week'[Week Start])\n"
V_RET = "  VAR _ret = TREATAS(@@RKEYS@@, 'Retailer'[Retailer Key])\n"
V_CAT = "  VAR _cat = TREATAS({@@CAT@@}, 'Product'[Category])\n"
V_MINE = "  VAR _mine = TREATAS({@@MINE@@}, 'Product'[Brand])\n"
V_SET = "  VAR _set = TREATAS(@@SET@@, 'Product'[Brand])\n"
V_WK13 = "  VAR _wk = FILTER(ALL('Week'[Week Start]), 'Week'[Week Start] > @@WEEK@@ - 91 && 'Week'[Week Start] <= @@WEEK@@)\n"
V_SKS = ("  VAR _m = CALCULATETABLE(VALUES('Product Match'[Match ID]), 'Product Match'[Product SK] = @@SK@@)\n"
         "  VAR _sks = UNION({@@SK@@}, SELECTCOLUMNS(FILTER(ALL('Product Match'), 'Product Match'[Match ID] IN _m), \"sk\", 'Product Match'[Product SK]))\n"
         "  VAR _f = TREATAS(_sks, 'Product'[Product SK])\n")
PROD = "'Product'[Product SK], 'Product'[Product], 'Product'[Brand], 'Retailer'[Retailer]"

Q = {}
Q["kpi-mine"] = "DEFINE\n" + V_WEEK + V_RET + V_CAT + V_MINE + """EVALUATE
  CALCULATETABLE(
    ROW(
      "Listed", [Listed SKUs], "ListedPW", [Listed SKUs PW],
      "Share", [Share of Assortment %], "SharePW", [Share of Assortment % PW], "CatListed", [Category Listed SKUs],
      "Promo", [Promo Share %], "PromoPW", [Promo Share % PW], "CatPromo", [Category Promo Share %],
      "SoV", [Promo Share of Voice %], "SoVPW", [Promo Share of Voice % PW], "CatPromoSKUs", [Category Promo SKUs],
      "Disc", [Avg Discount Depth %], "DiscPW", [Avg Discount Depth % PW], "CatDisc", [Category Avg Discount Depth %],
      "Idx", [Price Index vs Category], "IdxPW", [Price Index vs Category PW],
      "Ppkg", [Avg Regular Price per kg], "CatPpkg", [Category Avg Regular Price per kg],
      "OOS", [OOS Rate %], "OOSPW", [OOS Rate % PW], "CatOOS", [Category OOS Rate %], "OOSSKUs", [OOS SKUs]
    ),
    _week, _ret, _cat, _mine
  )
"""
Q["kpi-category"] = "DEFINE\n" + V_WEEK + V_RET + V_CAT + """EVALUATE
  CALCULATETABLE(
    ROW(
      "Listed", [Listed SKUs], "ListedPW", [Listed SKUs PW], "Promo", [Promo Share %], "PromoSKUs", [Promo SKUs],
      "Disc", [Avg Discount Depth %], "Ppkg", [Avg Regular Price per kg], "OOS", [OOS Rate %],
      "Up", [Price Increases], "Down", [Price Decreases], "New", [New Listings], "Delist", [Delistings]
    ),
    _week, _ret, _cat
  )
"""
Q["trend"] = "DEFINE\n" + V_WK13 + V_RET + V_CAT + V_SET + """EVALUATE
  SUMMARIZECOLUMNS(
    'Week'[Week Start], 'Week'[Week Label], 'Product'[Brand], _wk, _ret, _cat, _set,
    "Listed", [Listed SKUs], "Promo", [Promo Share %], "CatPromo", [Category Promo Share %],
    "Ppkg", [Avg Regular Price per kg], "CatPpkg", [Category Avg Regular Price per kg],
    "OOS", [OOS Rate %], "CatOOS", [Category OOS Rate %], "Disc", [Avg Discount Depth %]
  )
ORDER BY 'Week'[Week Start], 'Product'[Brand]
"""
Q["brand-retailer"] = "DEFINE\n" + V_WEEK + V_RET + V_CAT + """EVALUATE
  SUMMARIZECOLUMNS(
    'Retailer'[Retailer], 'Retailer'[Retailer Key], 'Product'[Brand], _week, _ret, _cat,
    "Listed", [Listed SKUs], "ListedPW", [Listed SKUs PW], "Promo", [Promo SKUs], "Disc", [Avg Discount Depth %],
    "Ppkg", [Avg Regular Price per kg], "CatPpkg", [Category Avg Regular Price per kg],
    "CatListed", [Category Listed SKUs], "CatPromo", [Category Promo SKUs], "CatDisc", [Category Avg Discount Depth %],
    "OOS", [OOS SKUs]
  )
ORDER BY 'Retailer'[Retailer], [Listed] DESC
"""
Q["mine-retailers"] = "DEFINE\n" + V_WEEK + V_MINE + """EVALUATE
  SUMMARIZECOLUMNS(
    'Retailer'[Retailer], 'Retailer'[Retailer Sort], _week, _mine,
    "Listed", [Listed SKUs], "AllListed", CALCULATE([Listed SKUs], REMOVEFILTERS('Product')),
    "Promo", [Promo Share %], "AllPromo", CALCULATE([Promo Share %], REMOVEFILTERS('Product')),
    "OOS", [OOS SKUs]
  )
ORDER BY 'Retailer'[Retailer Sort]
"""
Q["mine-category-retailer"] = "DEFINE\n" + V_WEEK + V_MINE + """EVALUATE
  SUMMARIZECOLUMNS('Product'[Category], 'Retailer'[Retailer], 'Retailer'[Retailer Sort], _week, _mine, "Listed", [Listed SKUs])
ORDER BY 'Product'[Category], 'Retailer'[Retailer Sort]
"""
Q["moves"] = "DEFINE\n" + V_WEEK + V_RET + V_CAT + V_SET + f"""  VAR _rows =
    SUMMARIZECOLUMNS(
      {PROD}, _week, _ret, _cat, _set,
      "Prev", [Previous Effective Price], "Now", [Effective Price Now], "Reg", [Regular Price Change],
      "Start", [Promo Starts], "End", [Promo Ends]
    )
EVALUATE
  TOPN(10, FILTER(_rows, NOT ISBLANK([Prev]) && [Prev] > 0 && [Now] <> [Prev]), ABS(DIVIDE([Now], [Prev]) - 1), DESC)
"""
Q["price-changes"] = "DEFINE\n" + V_WEEK + V_RET + V_CAT + f"""EVALUATE
  FILTER(
    SUMMARIZECOLUMNS(
      {PROD}, _week, _ret, _cat,
      "Prev", [Previous Shelf Price], "Now", [Shelf Price], "Chg", [Regular Price Change],
      "Promo", [Promo Price Now], "Start", [Promo Starts]
    ),
    NOT ISBLANK([Chg])
  )
ORDER BY [Chg] DESC
"""
Q["new-listings"] = "DEFINE\n" + V_WEEK + V_RET + V_CAT + f"""EVALUATE
  SUMMARIZECOLUMNS(
    {PROD}, _week, _ret, _cat, KEEPFILTERS(TREATAS({{TRUE()}}, 'Shelf'[Is New Listing])),
    "N", [Listed SKUs], "Now", [Shelf Price], "Promo", [Promo Price Now]
  )
ORDER BY 'Product'[Brand]
"""
Q["delistings"] = "DEFINE\n" + V_WEEK + V_RET + V_CAT + f"""EVALUATE
  SUMMARIZECOLUMNS({PROD}, _week, _ret, _cat, "N", [Delistings], "Last", [Delisted Last Price])
ORDER BY 'Product'[Brand]
"""
Q["oos"] = "DEFINE\n" + V_WEEK + V_RET + V_CAT + f"""EVALUATE
  SUMMARIZECOLUMNS({PROD}, _week, _ret, _cat, KEEPFILTERS(TREATAS({{FALSE()}}, 'Shelf'[In Stock])), "N", [Listed SKUs], "Now", [Shelf Price])
ORDER BY 'Product'[Brand]
"""
Q["promo-mix"] = "DEFINE\n" + V_WEEK + V_CAT + """EVALUATE
  SUMMARIZECOLUMNS('Retailer'[Retailer], 'Retailer'[Retailer Sort], 'Shelf'[Promo Type], _week, _cat, "N", [Promo SKUs])
ORDER BY 'Retailer'[Retailer Sort], 'Shelf'[Promo Type]
"""
Q["lvlt-kpi"] = "DEFINE\n" + V_WEEK + V_MINE + """EVALUATE
  CALCULATETABLE(
    ROW(
      "Shared", [Shared SKUs], "Gap", [Avg LV Price Gap %], "LVd", [LV Dearer SKUs], "LTd", [LT Dearer SKUs],
      "Same", [Same Price SKUs], "LVp", [LV Promo Share %], "LTp", [LT Promo Share %],
      "MineShared", CALCULATE([Shared SKUs], _mine), "MineGap", CALCULATE([Avg LV Price Gap %], _mine)
    ),
    _week
  )
"""
Q["lvlt-brands"] = "DEFINE\n" + V_WEEK + """EVALUATE
  FILTER(
    SUMMARIZECOLUMNS('Product'[Brand], _week, "Shared", [Shared SKUs], "Gap", [Avg LV Price Gap %]),
    [Shared] >= 8 || 'Product'[Brand] IN @@SET@@
  )
ORDER BY [Gap] DESC
"""
Q["lvlt-products"] = "DEFINE\n" + V_WEEK + """EVALUATE
  SUMMARIZECOLUMNS('Product'[Product SK], 'Product'[Product], 'Product'[Brand], _week, "LV", [LV Price], "LT", [LT Price])
ORDER BY 'Product'[Brand]
"""
Q["insights"] = "DEFINE\n" + V_WEEK + """EVALUATE
  CALCULATETABLE(
    SELECTCOLUMNS(
      FILTER(
        'Insight',
        (ISBLANK('Insight'[Brand]) || 'Insight'[Brand] IN @@SET@@)
          && (ISBLANK('Insight'[Retailer Key]) || 'Insight'[Retailer Key] IN @@RKEYS@@)
          && (@@CATCOND@@)
      ),
      "Id", 'Insight'[Insight ID], "Severity", 'Insight'[Severity], "Rank", 'Insight'[Severity Rank],
      "Type", 'Insight'[Insight Type], "Level", 'Insight'[Scope Level], "Retailer", 'Insight'[Retailer Key],
      "Category", 'Insight'[Category], "Brand", 'Insight'[Brand], "ProductSK", 'Insight'[Product SK],
      "Title", 'Insight'[Title], "Text", 'Insight'[Text], "Action", 'Insight'[Action],
      "Page", 'Insight'[Target Page], "Priority", 'Insight'[Priority], "By", 'Insight'[Generated By]
    ),
    _week
  )
ORDER BY [Rank], [Priority] DESC
"""
Q["digest"] = "DEFINE\n" + V_WEEK + """EVALUATE
  CALCULATETABLE(
    SELECTCOLUMNS(
      FILTER('Digest', 'Digest'[Brand] = @@MINE@@),
      "Text", 'Digest'[Digest Text], "By", 'Digest'[Generated By], "High", 'Digest'[High Count], "N", 'Digest'[Insight Count]
    ),
    _week
  )
"""
Q["product-list"] = "DEFINE\n" + V_WEEK + V_RET + V_CAT + V_MINE + """EVALUATE
  SUMMARIZECOLUMNS('Product'[Product SK], 'Product'[Product], 'Retailer'[Retailer], _week, _ret, _cat, _mine, "Now", [Shelf Price], "N", [Listed SKUs])
ORDER BY 'Product'[Product]
"""
Q["product-info"] = """EVALUATE
  CALCULATETABLE(
    SELECTCOLUMNS(
      'Product',
      "SK", 'Product'[Product SK], "Name", 'Product'[Product], "Brand", 'Product'[Brand],
      "Manufacturer", 'Product'[Manufacturer], "Origin", 'Product'[Origin Country], "Category", 'Product'[Category],
      "Native", 'Product'[Native Category L2], "Weight", 'Product'[Net Weight], "Image", 'Product'[Image URL],
      "Url", 'Product'[Product URL], "ID", 'Product'[Product ID], "RetailerKey", 'Product'[Retailer Key]
    ),
    'Product'[Product SK] = @@SK@@
  )
"""
Q["product-history"] = "DEFINE\n" + V_SKS + "  VAR _wk = FILTER(ALL('Week'[Week Start]), 'Week'[Week Start] > @@WEEK@@ - 378 && 'Week'[Week Start] <= @@WEEK@@)\n" + """EVALUATE
  SUMMARIZECOLUMNS(
    'Week'[Week Start], 'Retailer'[Retailer], 'Retailer'[Retailer Sort], _f, _wk,
    "Reg", [Shelf Price], "Promo", [Promo Price Now], "OOS", [OOS SKUs], "Listed", [Listed SKUs]
  )
ORDER BY 'Retailer'[Retailer Sort], 'Week'[Week Start]
"""
Q["product-now"] = "DEFINE\n" + V_WEEK + V_SKS + """EVALUATE
  SUMMARIZECOLUMNS(
    'Retailer'[Retailer], 'Retailer'[Retailer Sort], 'Product'[Product SK], 'Product'[Product], _f, _week,
    "Reg", [Shelf Price], "Promo", [Promo Price Now], "Ppkg", [Price per kg], "Low30", [Lowest Price 30d],
    "PW12", [Promo Weeks Last 12], "OOS", [OOS SKUs], "Listed", [Listed SKUs]
  )
ORDER BY 'Retailer'[Retailer Sort]
"""

for k, v in Q.items():
    with open(os.path.join(OUT, f"{k}.dax"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write(v)
print(len(Q), "queries ->", os.path.normpath(OUT))
