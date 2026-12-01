# Fabric notebook source

# METADATA ********************

# META {
# META   "dependencies": {
# META     "lakehouse": {
# META       "default_lakehouse": "aa1781d4-7888-47fd-827a-130f1b8236d9",
# META       "default_lakehouse_name": "RetailPriceLH",
# META       "default_lakehouse_workspace_id": "973cf956-bde2-4558-a6ce-d87e89f17c5e"
# META     }
# META   }
# META }

# CELL ********************

# ShelfWatch Baltics — build silver + gold tables in RetailPriceLH (schema `sw`)
# Source: shortcuts dbo.Retail_Rimi, Retail_Rimi_LT, Retail_Barbora, Retail_Barbora_LT, Retail_IKI_LT
# Cells are separated by lines starting with "# %% CELL".

# CELL ********************

# %% CELL
from pyspark.sql import functions as F, Window as W, types as T
import pandas as pd, re, html

SCHEMA = "sw"
spark.sql(f"CREATE SCHEMA IF NOT EXISTS {SCHEMA}")

ACC_FROM = "ĀČĒĢĪĶĻŅŠŪŽĄĘĖĮŲÄÖÜÕÉāčēģīķļņšūžąęėįųäöüõé"
ACC_TO   = "ACEGIKLNSUZAEEIUAOUOEacegiklnsuzaeeiuaouoe"

def unaccent(c):
    return F.translate(c, ACC_FROM, ACC_TO)

def num(c):
    """'16,29\\n' / '€ 3.32 ' -> 16.29"""
    return F.regexp_replace(F.regexp_replace(F.col(c).cast("string"), r"[\s€]", ""), ",", ".").cast("double")

def to_dec(df):
    """Gold tables: Double -> decimal(18,4) (Direct Lake / Power BI best practice)."""
    for fld in df.schema.fields:
        if isinstance(fld.dataType, T.DoubleType):
            df = df.withColumn(fld.name, F.col(fld.name).cast("decimal(18,4)"))
    return df

def save(df, name):
    to_dec(df).write.mode("overwrite").option("overwriteSchema", "true").saveAsTable(f"{SCHEMA}.{name}")

def blank_to_null(c):
    return F.when(F.trim(F.col(c).cast("string")).isin("", "None", "null"), None).otherwise(F.col(c).cast("string"))

# CELL ********************

# %% CELL  Rimi (LV / LT)
def load_rimi(table, retailer_key):
    df = spark.read.table(f"dbo.{table}")
    path = F.regexp_extract("productpage", r"/produkt(?:i|ai)/(.*)/p/[0-9A-Za-z]+", 1)
    segs = F.split(path, "/")
    n = F.size(segs)
    label = F.lower(F.concat_ws(" ", F.col("PriceLabelText"), F.col("DiscountLabel")))
    promo = F.col("DiscountPrice").cast("double")
    return df.select(
        F.lit(retailer_key).alias("retailer_key"),
        F.to_date("InsertDate").alias("snapshot_date"),
        F.col("ProductID").cast("string").alias("product_id"),
        F.trim("ProductName").alias("product_name"),
        blank_to_null("BrandName").alias("brand_raw"),
        F.regexp_replace(blank_to_null("ManufacturerName"), "&amp;", "&").alias("manufacturer"),
        blank_to_null("CountryOfOrigin").alias("origin_country"),
        F.when(n >= 2, segs[0]).alias("cat1"),
        F.when(n >= 3, segs[1]).alias("cat2"),
        F.when(n >= 4, segs[2]).alias("cat3"),
        n.alias("path_depth"),
        F.col("productpage").alias("product_url"),
        blank_to_null("ImageURL").alias("image_url"),
        F.trim("WeightQuantity").alias("net_weight_text"),
        F.col("Price").cast("double").alias("shelf_price"),
        promo.alias("promo_price"),
        promo.isNotNull().alias("is_promo"),
        F.when(promo.isNull(), None)
         .when(label.rlike("vairāk|vairak|įsidėk|isidek|2 už|2 uz|x2|3 už"), "Vairāku preču akcija")
         .when(label.rlike("kart|kortel"), "Lojalitātes karte")
         .otherwise("Standarta atlaide").alias("promo_type"),
        F.trim(F.concat_ws(" · ", F.col("PriceLabelText"), F.col("DiscountLabel"))).alias("promo_label"),
        num("PricePerUnit").alias("unit_price_regular"),
        num("DiscountPricePerUnit").alias("unit_price_promo"),
        F.regexp_extract(F.lower(F.trim("WeightQuantity")), r"(kg|ml|l|g)$", 1).alias("unit"),
        (F.col("AvailabilityStatus") == "Available").alias("in_stock"),
    )

# CELL ********************

# %% CELL  Barbora (LV / LT)
def load_barbora(table, retailer_key, base_url):
    df = spark.read.table(f"dbo.{table}")
    cur = F.col("Price").cast("double")
    old = F.when(F.trim(F.col("OldPrice")) != "", F.col("OldPrice").cast("double"))
    segs = F.split("CategoryNameFullPath", "/")
    n = F.size(segs)
    ptype = F.coalesce(F.col("PromotionType"), F.lit(""))
    is_promo = old.isNotNull() | (ptype != "")
    cup = F.col("ComparativeUnitPrice").cast("double")
    return df.select(
        F.lit(retailer_key).alias("retailer_key"),
        F.to_date("InsertDate").alias("snapshot_date"),
        F.col("ProductID").cast("string").alias("product_id"),
        F.trim("Title").alias("product_name"),
        blank_to_null("BrandName").alias("brand_raw"),
        F.lit(None).cast("string").alias("manufacturer"),
        blank_to_null("OriginCountry").alias("origin_country"),
        F.when(n >= 3, segs[2]).alias("cat1"),
        F.when(n >= 4, segs[3]).alias("cat2"),
        F.when(n >= 5, segs[4]).alias("cat3"),
        (n - 2).alias("path_depth"),
        F.concat(F.lit(base_url), F.col("productpage")).alias("product_url"),
        blank_to_null("ImageURL").alias("image_url"),
        F.concat_ws(" ", F.col("NetWeight").cast("double").cast("string"), F.col("Unit")).alias("net_weight_text"),
        F.coalesce(old, cur).alias("shelf_price"),
        F.when(old.isNotNull(), cur).alias("promo_price"),
        is_promo.alias("is_promo"),
        F.when(~is_promo, None)
         .when((ptype == "XForY") | (F.col("MixAndMatch").cast("string") == "1"), "Vairāku preču akcija")
         .when((F.col("LoyaltyCardRequired").cast("string") == "1") | F.lower(ptype).contains("loyalty"), "Lojalitātes karte")
         .otherwise("Standarta atlaide").alias("promo_type"),
        F.when(is_promo, F.concat_ws(" · ", ptype, F.concat(F.col("DiscountPercentage"), F.lit("%")))).alias("promo_label"),
        F.when(old.isNotNull() & (cur > 0), cup * old / cur).otherwise(cup).alias("unit_price_regular"),
        F.when(old.isNotNull(), cup).alias("unit_price_promo"),
        F.lower(F.col("ComparativeUnit")).alias("unit"),
        (F.col("Status") == "active").alias("in_stock"),
    )

# CELL ********************

# %% CELL  IKI (LT)
def load_iki():
    df = spark.read.table("dbo.Retail_IKI_LT")
    shelf = F.col("actualPrice").cast("double")
    loy = F.when(F.col("loyaltyPrice") < F.col("actualPrice"), F.col("loyaltyPrice").cast("double"))
    has_multi = blank_to_null("promo_id").isNotNull()
    is_promo = loy.isNotNull() | has_multi
    return df.select(
        F.lit("IKI_LT").alias("retailer_key"),
        F.to_date("InsertDate").alias("snapshot_date"),
        F.col("id").cast("string").alias("product_id"),
        F.trim("name_lt").alias("product_name"),
        F.lit(None).cast("string").alias("brand_raw"),
        blank_to_null("supplier").alias("manufacturer"),
        blank_to_null("countryOfOrigin").alias("origin_country"),
        F.lit(None).cast("string").alias("cat1"),
        F.lit(None).cast("string").alias("cat2"),
        F.lit(None).cast("string").alias("cat3"),
        F.lit(0).alias("path_depth"),
        F.col("productpage").alias("product_url"),
        blank_to_null("PhotoURL").alias("image_url"),
        F.concat_ws(" ", F.col("ConversionValue").cast("string"), F.col("unitOfMeasure")).alias("net_weight_text"),
        shelf.alias("shelf_price"),
        loy.alias("promo_price"),
        is_promo.alias("is_promo"),
        F.when(loy.isNotNull(), "Lojalitātes karte").when(has_multi, "Vairāku preču akcija").alias("promo_type"),
        F.when(has_multi, F.concat_ws(" ", F.lit("Buy"), F.col("promo_buyQuantity").cast("string"), F.lit("get"), F.col("promo_getQuantity").cast("string"))).alias("promo_label"),
        F.when(F.col("ConversionToKG") > 0, shelf / F.col("ConversionToKG")).alias("unit_price_regular"),
        F.when((F.col("ConversionToKG") > 0) & loy.isNotNull(), loy / F.col("ConversionToKG")).alias("unit_price_promo"),
        F.lit("kg").alias("unit"),
        F.col("isInStock").cast("boolean").alias("in_stock"),
    )

# CELL ********************

# %% CELL  Union, one snapshot per retailer-week, dedupe products
raw = (load_rimi("Retail_Rimi", "RIMI_LV")
       .unionByName(load_rimi("Retail_Rimi_LT", "RIMI_LT"))
       .unionByName(load_barbora("Retail_Barbora", "BARBORA_LV", "https://www.barbora.lv/produkti/"))
       .unionByName(load_barbora("Retail_Barbora_LT", "BARBORA_LT", "https://www.barbora.lt/produktai/"))
       .unionByName(load_iki()))

raw = raw.withColumn("week_start", F.date_trunc("week", F.col("snapshot_date")).cast("date"))
w_last = W.partitionBy("retailer_key", "week_start")
raw = raw.withColumn("_max_snap", F.max("snapshot_date").over(w_last)).filter(F.col("snapshot_date") == F.col("_max_snap")).drop("_max_snap")
w_dup = W.partitionBy("retailer_key", "week_start", "product_id").orderBy(F.col("path_depth").desc(), F.col("shelf_price").desc_nulls_last())
silver = raw.withColumn("_rn", F.row_number().over(w_dup)).filter("_rn = 1").drop("_rn")
silver = silver.withColumn("discount_pct", F.when(F.col("promo_price").isNotNull() & (F.col("shelf_price") > 0), 1 - F.col("promo_price") / F.col("shelf_price")))
silver = silver.withColumn("effective_price", F.coalesce("promo_price", "shelf_price"))
silver = silver.withColumn("unit_price_effective", F.coalesce("unit_price_promo", "unit_price_regular"))
silver.cache()
silver.write.mode("overwrite").option("overwriteSchema", "true").saveAsTable(f"{SCHEMA}.silver_price_weekly")
print("silver rows:", silver.count())

# CELL ********************

# %% CELL  Brand normalisation (+ IKI brand extraction from the product name)
def norm_brand(c):
    b = F.upper(unaccent(F.trim(c)))
    b = F.regexp_replace(b, "[’`´]", "'")
    b = F.regexp_replace(b, r"\s+", " ")
    return (F.when(b == "KIT KAT", "KITKAT")
             .when(b.isin("LAYS", "LAY S"), "LAY'S")
             .when(b == "FAZER", "KARL FAZER")
             .when(b == "", None)
             .otherwise(b))

w_prod_last = W.partitionBy("retailer_key", "product_id").orderBy(F.col("week_start").desc())
latest = silver.withColumn("_rn", F.row_number().over(w_prod_last)).filter("_rn = 1").drop("_rn")
brand_hist = (silver.where(F.col("brand_raw").isNotNull())
              .withColumn("_rn", F.row_number().over(w_prod_last)).filter("_rn = 1")
              .select("retailer_key", "product_id", norm_brand(F.col("brand_raw")).alias("brand")))
prod = latest.join(brand_hist, ["retailer_key", "product_id"], "left")

known = [r.brand for r in brand_hist.groupBy("brand").count().where("count >= 2 AND length(brand) >= 3").collect() if r.brand]
known = sorted(set(known), key=len, reverse=True)
known_b = spark.sparkContext.broadcast(known)

@F.udf(T.StringType())
def brand_from_name(name):
    if not name:
        return None
    up = name.upper()
    for tr_f, tr_t in zip(ACC_FROM, ACC_TO):
        up = up.replace(tr_f.upper(), tr_t.upper())
    for b in known_b.value:
        if re.search(r"(?<![A-Z0-9])" + re.escape(b) + r"(?![A-Z0-9])", up):
            return b
    m = re.findall(r"\b([A-Z][A-Z0-9'&.\-]{1,}(?:\s[A-Z][A-Z0-9'&.\-]{1,})*)\b", up)
    return m[0] if m else None

prod = prod.withColumn("brand", F.when(F.col("brand").isNull() & (F.col("retailer_key") == "IKI_LT"), brand_from_name("product_name")).otherwise(F.col("brand")))

PRIVATE = ["RIMI", "RIMI SMART", "SELECTION BY RIMI", "RIMI BASIC", "IKI", "IKI CLEVER", "MAXIMA", "FAVORIT", "BARBORA", "CLEVER"]
prod = prod.withColumn("is_private_label", F.col("brand").isin(PRIVATE))

# CELL ********************

# %% CELL  Standard category (EN) from category path, falling back to product name
def lvl(c):
    return F.lower(unaccent(F.coalesce(F.col(c), F.lit(""))))
name_txt = F.lower(unaccent(F.col("product_name")))
def by_path(t):
    t = F.when(t == "", None).otherwise(t)
    return (F.when(t.rlike("sokolad|chocolate"), "Šokolāde")
             .when(t.rlike("konfekt|saldain|zelej|karamel|kosl|candy|candies|sweets|saldum|zefyr|marmelad"), "Konfektes un saldumi")
             .when(t.rlike("cepum|vafel|vafl|sausain|biscuit|cookie|waffle|pyragai|javinuk|kukuruz"), "Cepumi un vafeles")
             .when(t.rlike("cips|uzkod|trasku|krekeri|chips|snack|lazdel|popkorn|uzkand"), "Sāļās uzkodas")
             .when(t.rlike("riekst|riesut|sekl|nuts|zavet|dziovint|seed"), "Rieksti un žāvēti augļi")
             .when(t.rlike("maize|duon|konditor|bread|bakery|torte|kuk"), "Maize un konditoreja")
             .when(t.rlike("konserv|canned"), "Konservi")
             .when(t.rlike("garsviel|merce|buljon|majonez|piedev|spice|sauce|prieskon|padaz"), "Garšvielas un mērces")
             .when(t.rlike("pasaules-virtuve|world"), "Pasaules virtuve")
             .when(t.rlike("dzerien|sula|sulas|nektar|juice|drink|gerim"), "Sulas un dzērieni"))
def by_name(t):
    return (F.when(t.rlike("sausain|vafl|cepum|vafel|pyragai"), "Cepumi un vafeles")
             .when(t.rlike("trasku|krekeri|uzkand|cips|spragesi|lazdel"), "Sāļās uzkodas")
             .when(t.rlike("riesut|riekst|migdol|dziovint|seklos|mandel"), "Rieksti un žāvēti augļi")
             .when(t.rlike("sokolad|batonel|batonin"), "Šokolāde")
             .when(t.rlike("saldain|konfekt|guminuk|zelej|karamel|zefyr|zefir|ledinuk|draze|kramtom"), "Konfektes un saldumi"))
# most specific level first: L3 -> L2 -> L1 -> product name
prod = prod.withColumn("category", F.coalesce(by_path(lvl("cat3")), by_path(lvl("cat2")), by_path(lvl("cat1")), by_name(name_txt), F.lit("Citi")))

# grams from the product name (for cross-retailer matching)
g = F.regexp_extract(F.lower(F.col("product_name")), r"(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l)\b", 1)
u = F.regexp_extract(F.lower(F.col("product_name")), r"(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l)\b", 2)
multipack = F.lower(F.col("product_name")).rlike(r"\d+\s*[x×*]\s*\d+")
prod = prod.withColumn("size_g", F.when((g != "") & ~multipack, F.regexp_replace(g, ",", ".").cast("double") * F.when(u.isin("kg", "l"), 1000).otherwise(1)))

# CELL ********************

# %% CELL  dim_retailer, dim_week, dim_product, dim_brand, dim_category
dim_retailer = spark.createDataFrame([
    ("RIMI_LV", "Rimi", "LV", "Latvija", "Rimi LV", 1),
    ("BARBORA_LV", "Barbora", "LV", "Latvija", "Barbora LV", 2),
    ("RIMI_LT", "Rimi", "LT", "Lietuva", "Rimi LT", 3),
    ("BARBORA_LT", "Barbora", "LT", "Lietuva", "Barbora LT", 4),
    ("IKI_LT", "IKI", "LT", "Lietuva", "IKI LT", 5)],
    "retailer_key string, chain string, country_code string, country string, retailer string, retailer_sort int")
dim_retailer.write.mode("overwrite").option("overwriteSchema", "true").saveAsTable(f"{SCHEMA}.dim_retailer")

weeks = silver.select("week_start").distinct()
w_all = W.orderBy("week_start")
dim_week = (weeks.withColumn("week_index", F.row_number().over(w_all))
            .withColumn("iso_week", F.weekofyear("week_start"))
            .withColumn("iso_year", F.year(F.date_add("week_start", 3)))
            .withColumn("week_label", F.concat(F.lit("W"), F.lpad(F.col("iso_week").cast("string"), 2, "0"), F.lit(" "), F.col("iso_year").cast("string")))
            .withColumn("week_end", F.date_add("week_start", 6)))
max_idx = dim_week.agg(F.max("week_index")).first()[0]
dim_week = (dim_week.withColumn("weeks_ago", F.lit(max_idx) - F.col("week_index"))
            .withColumn("is_latest", F.col("weeks_ago") == 0)
            .withColumn("week_sort", F.col("week_index")))
dim_week.write.mode("overwrite").option("overwriteSchema", "true").saveAsTable(f"{SCHEMA}.dim_week")

dim_product = prod.select(
    F.concat_ws("|", "retailer_key", "product_id").alias("product_key"),
    "retailer_key", "product_id", "product_name",
    F.coalesce("brand", F.lit("(bez zīmola)")).alias("brand"),
    F.coalesce("is_private_label", F.lit(False)).alias("is_private_label"),
    "manufacturer", "origin_country", "category",
    F.coalesce("cat1", F.lit("")).alias("category_native_l1"),
    F.coalesce("cat2", F.lit("")).alias("category_native_l2"),
    F.coalesce("cat3", F.lit("")).alias("category_native_l3"),
    "product_url", "image_url", "net_weight_text", "size_g",
    F.col("week_start").alias("last_seen_week"))
dim_product = dim_product.withColumn("product_sk", F.dense_rank().over(W.orderBy("product_key")).cast("long"))
dim_product.cache()
save(dim_product, "dim_product")
sk = dim_product.select("product_key", "product_sk")

dim_brand = (dim_product.groupBy("brand").agg(F.count("*").alias("sku_count_all_time"), F.max("is_private_label").alias("is_private_label")))
dim_brand.write.mode("overwrite").option("overwriteSchema", "true").saveAsTable(f"{SCHEMA}.dim_brand")

cats = ["Šokolāde", "Konfektes un saldumi", "Cepumi un vafeles", "Sāļās uzkodas", "Rieksti un žāvēti augļi", "Maize un konditoreja", "Konservi", "Garšvielas un mērces", "Pasaules virtuve", "Sulas un dzērieni", "Citi"]
spark.createDataFrame([(c, i + 1) for i, c in enumerate(cats)], "category string, category_sort int") \
     .write.mode("overwrite").option("overwriteSchema", "true").saveAsTable(f"{SCHEMA}.dim_category")

# CELL ********************

# %% CELL  fact_shelf (one row per product, retailer, week)
f = silver.select(
    F.concat_ws("|", "retailer_key", "product_id").alias("product_key"),
    "retailer_key", "week_start", "snapshot_date", "shelf_price", "promo_price", "effective_price",
    "is_promo", "promo_type", "promo_label", "discount_pct", "unit_price_regular", "unit_price_effective", "unit", "in_stock")

rw = silver.select("retailer_key", "week_start").distinct()
rw = rw.withColumn("prev_retailer_week", F.lag("week_start").over(W.partitionBy("retailer_key").orderBy("week_start")))
f = f.join(rw, ["retailer_key", "week_start"], "left")

wp = W.partitionBy("product_key").orderBy("week_start")
f = (f.withColumn("prev_week", F.lag("week_start").over(wp))
      .withColumn("prev_shelf_price", F.lag("shelf_price").over(wp))
      .withColumn("prev_is_promo", F.lag("is_promo").over(wp))
      .withColumn("prev_effective_price", F.lag("effective_price").over(wp)))
cont = F.col("prev_week") == F.col("prev_retailer_week")
f = (f.withColumn("is_new_listing", F.col("prev_retailer_week").isNotNull() & (F.col("prev_week").isNull() | ~cont))
      .withColumn("_chg", F.when(cont & (F.col("prev_shelf_price") > 0) & (F.abs(F.col("shelf_price") - F.col("prev_shelf_price")) > 0.001), F.col("shelf_price") / F.col("prev_shelf_price") - 1))
      # > +80% / < -60% week-on-week is a unit or promo-as-regular artefact (e.g. IKI actualPrice), not a real price move
      .withColumn("price_anomaly", F.col("_chg").isNotNull() & ((F.col("_chg") > 0.8) | (F.col("_chg") < -0.6)))
      .withColumn("regular_price_change_pct", F.when(~F.col("price_anomaly"), F.col("_chg")))
      .drop("_chg")
      .withColumn("promo_started", cont & F.col("is_promo") & ~F.coalesce(F.col("prev_is_promo"), F.lit(False)))
      .withColumn("promo_ended", cont & ~F.col("is_promo") & F.coalesce(F.col("prev_is_promo"), F.lit(False))))

days = F.datediff("week_start", F.lit("2020-01-01"))
w30 = W.partitionBy("product_key").orderBy(days).rangeBetween(-28, 0)
w12 = W.partitionBy("product_key").orderBy("week_start").rowsBetween(-11, 0)
f = (f.withColumn("lowest_price_30d", F.min("effective_price").over(w30))
      .withColumn("promo_weeks_last12", F.sum(F.col("is_promo").cast("int")).over(w12))
      .withColumn("weeks_tracked_last12", F.count("*").over(w12))
      .withColumn("is_listed", F.lit(1))
      .withColumn("is_oos", (~F.col("in_stock")).cast("int"))
      .withColumn("is_promo_int", F.col("is_promo").cast("int"))
      .drop("prev_week"))
f = f.join(sk, "product_key")
save(f, "fact_shelf")
print("fact_shelf rows:", spark.table(f"{SCHEMA}.fact_shelf").count())

# CELL ********************

# %% CELL  fact_delisting (in previous retailer week, missing this week)
cur_keys = f.select("retailer_key", "week_start", "product_key")
prev_rows = (f.select("retailer_key", F.col("week_start").alias("prev_retailer_week"), "product_key", F.col("shelf_price").alias("last_shelf_price"))
             .join(rw.where("prev_retailer_week IS NOT NULL"), ["retailer_key", "prev_retailer_week"]))
delist = prev_rows.join(cur_keys, ["retailer_key", "week_start", "product_key"], "left_anti")
save(delist.select("retailer_key", "week_start", "product_key", "last_shelf_price").join(sk, "product_key"), "fact_delisting")

# CELL ********************

# %% CELL  fact_lvlt (Rimi LV vs Rimi LT, same product id)
lv = f.where("retailer_key = 'RIMI_LV'").select("week_start", F.split("product_key", r"\|")[1].alias("product_id"), F.col("product_key").alias("product_key_lv"), F.col("shelf_price").alias("lv_shelf_price"), F.col("is_promo").alias("lv_is_promo"), F.col("effective_price").alias("lv_effective_price"))
lt = f.where("retailer_key = 'RIMI_LT'").select("week_start", F.split("product_key", r"\|")[1].alias("product_id"), F.col("product_key").alias("product_key_lt"), F.col("shelf_price").alias("lt_shelf_price"), F.col("is_promo").alias("lt_is_promo"), F.col("effective_price").alias("lt_effective_price"))
lvlt = (lv.join(lt, ["week_start", "product_id"])
          .where("lv_shelf_price > 0 AND lt_shelf_price > 0")
          .withColumn("gap_pct", F.col("lv_shelf_price") / F.col("lt_shelf_price") - 1)
          .withColumn("gap_flag", F.when(F.col("gap_pct") > 0.005, "LV dearer").when(F.col("gap_pct") < -0.005, "LT dearer").otherwise("Same price")))
lvlt = (lvlt.join(sk.withColumnRenamed("product_key", "product_key_lv").withColumnRenamed("product_sk", "product_sk_lv"), "product_key_lv")
            .join(sk.withColumnRenamed("product_key", "product_key_lt").withColumnRenamed("product_sk", "product_sk_lt"), "product_key_lt"))
save(lvlt, "fact_lvlt")

# CELL ********************

# %% CELL  Cross-retailer product matching within a country (brand + size + name tokens)
STOP = {"ar", "un", "su", "ir", "ar.", "g", "kg", "ml", "l", "gab", "vnt", "x", "the", "with", "and"}
def tokens(name, brand):
    t = name.lower()
    for a, b in zip(ACC_FROM.lower(), ACC_TO.lower()):
        t = t.replace(a, b)
    t = re.sub(r"\d+(?:[.,]\d+)?\s*(kg|g|ml|l)\b", " ", t)
    t = re.sub(r"[^a-z0-9 ]", " ", t)
    btoks = set((brand or "").lower().split())
    return {w for w in t.split() if len(w) > 1 and w not in STOP and w not in btoks}

pdf = (dim_product.join(dim_retailer.select("retailer_key", "country_code"), "retailer_key")
       .where("size_g IS NOT NULL AND brand <> '(bez zīmola)'")
       .select("product_key", "retailer_key", "country_code", "brand", "size_g", "product_name").toPandas())
pdf["tok"] = [tokens(n, b) for n, b in zip(pdf.product_name, pdf.brand)]
rows = []
gid = 0
for (cc, brand, size), grp in pdf.groupby(["country_code", "brand", "size_g"]):
    if grp.retailer_key.nunique() < 2:
        continue
    items = grp.to_dict("records")
    used = set()
    for i, a in enumerate(items):
        if a["product_key"] in used:
            continue
        group = [a]
        for b in items[i + 1:]:
            if b["product_key"] in used or b["retailer_key"] in {x["retailer_key"] for x in group}:
                continue
            inter = len(a["tok"] & b["tok"]); uni = len(a["tok"] | b["tok"]) or 1
            if inter / uni >= 0.6 and len(a["tok"]) >= 2:
                group.append(b)
        if len(group) > 1:
            gid += 1
            for x in group:
                used.add(x["product_key"])
                rows.append((f"M{gid:06d}", x["product_key"], cc))
match = spark.createDataFrame(rows or [("M000000", "none", "LV")], "match_id string, product_key string, country_code string")
save(match.join(sk, "product_key"), "bridge_product_match")
print("matched groups:", gid)

# CELL ********************

# %% CELL  Summary
for t in ["silver_price_weekly", "dim_product", "dim_week", "fact_shelf", "fact_delisting", "fact_lvlt", "bridge_product_match"]:
    print(t, spark.table(f"{SCHEMA}.{t}").count())

# CELL ********************

# %% CELL  Chain: generate the weekly AI insights on the fresh gold tables
RUN_INSIGHTS = True
if RUN_INSIGHTS:
    notebookutils.notebook.run("nb_sw_02_insights", 3600)
