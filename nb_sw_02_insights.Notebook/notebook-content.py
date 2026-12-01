# Fabric notebook source

# METADATA ********************

# META {
# META   "kernel_info": {
# META     "name": "synapse_pyspark"
# META   },
# META   "dependencies": {
# META     "lakehouse": {
# META       "default_lakehouse": "aa1781d4-7888-47fd-827a-130f1b8236d9",
# META       "default_lakehouse_name": "RetailPriceLH",
# META       "default_lakehouse_workspace_id": "973cf956-bde2-4558-a6ce-d87e89f17c5e"
# META     }
# META   }
# META }

# CELL ********************

# ShelfWatch Baltics — weekly insights: rules find the facts, Fabric AI functions phrase them.
# Output: sw.fact_insight (one row per insight), sw.fact_digest (weekly summary per brand).
# Data sent to the model: only aggregated public shelf data (prices, promo shares, product names). No personal data.

# METADATA ********************

# META {
# META   "language": "python",
# META   "language_group": "synapse_pyspark"
# META }

# CELL ********************

# %% CELL
WEEKS_TO_BUILD = 2          # latest N weeks (re-generated idempotently)
AI_MAX_INSIGHTS = 600       # per week, highest priority first; the rest keep the rule text
AI_DIGEST_BRANDS = 120      # brands with the most SKUs get a weekly AI digest
USE_AI = True

# METADATA ********************

# META {
# META   "language": "python",
# META   "language_group": "synapse_pyspark"
# META }

# CELL ********************

# %% CELL
from pyspark.sql import functions as F
import pandas as pd, numpy as np, datetime as dt, hashlib

S = "sw"
weeks = spark.table(f"{S}.dim_week").orderBy(F.col("week_start").desc()).limit(WEEKS_TO_BUILD + 1).toPandas()
target_weeks = sorted(weeks.week_start.tolist())[-WEEKS_TO_BUILD:]
min_week = sorted(weeks.week_start.tolist())[0]

prod = spark.table(f"{S}.dim_product").select("product_key", "product_name", "brand", "category", "is_private_label")
ret = spark.table(f"{S}.dim_retailer").select("retailer_key", "retailer", "country_code")
fs = (spark.table(f"{S}.fact_shelf").where(F.col("week_start") >= F.lit(min_week))
      .join(prod, "product_key").join(ret, "retailer_key").toPandas())
from decimal import Decimal
def dec_to_float(df):
    for c in df.columns:
        if df[c].dtype == object and df[c].map(lambda v: isinstance(v, Decimal)).any():
            df[c] = df[c].map(lambda v: round(float(v), 4) if isinstance(v, Decimal) else v)
    return df
fs = dec_to_float(fs)
fs["week_start"] = pd.to_datetime(fs.week_start).dt.date
fs["prev_retailer_week"] = pd.to_datetime(fs.prev_retailer_week).dt.date
dl = (spark.table(f"{S}.fact_delisting").where(F.col("week_start") >= F.lit(min_week))
      .join(prod, "product_key").join(ret, "retailer_key").toPandas())
dl["week_start"] = pd.to_datetime(dl.week_start).dt.date
lvlt = (spark.table(f"{S}.fact_lvlt").where(F.col("week_start") >= F.lit(min_week))
        .join(prod.withColumnRenamed("product_key", "product_key_lv"), "product_key_lv").toPandas())
lvlt = dec_to_float(lvlt)
dl = dec_to_float(dl)
lvlt["week_start"] = pd.to_datetime(lvlt.week_start).dt.date
match = spark.table(f"{S}.bridge_product_match").toPandas()
print(len(fs), "shelf rows;", target_weeks)

# METADATA ********************

# META {
# META   "language": "python",
# META   "language_group": "synapse_pyspark"
# META }

# CELL ********************

# %% CELL  Rules
def pct(x):
    return f"{x*100:.0f} %"

def eur(x):
    return f"{x:.2f} €".replace(".", ",")

insights = []
def add(week, sev, itype, level, retailer_key, category, brand, product_key, title, text, action, page, score, facts):
    iid = hashlib.md5(f"{week}|{itype}|{level}|{retailer_key}|{category}|{brand}|{product_key}|{title}".encode()).hexdigest()[:16]
    insights.append(dict(insight_id=iid, week_start=week, severity=sev, insight_type=itype, scope_level=level,
                         retailer_key=retailer_key, category=category, brand=brand, product_key=product_key,
                         rule_title=title, rule_text=text, rule_action=action, target_page=page,
                         priority=score, facts=facts))

for wk in target_weeks:
    cur = fs[fs.week_start == wk]
    if cur.empty:
        continue
    # previous retailer week rows
    prevmap = cur.groupby("retailer_key").prev_retailer_week.first().to_dict()
    prev = pd.concat([fs[(fs.retailer_key == r) & (fs.week_start == pw)] for r, pw in prevmap.items() if pw is not None] or [cur.iloc[0:0]])

    def agg(df):
        g = df.groupby(["retailer_key", "retailer", "category", "brand"])
        return g.agg(skus=("product_key", "count"), promo=("is_promo_int", "sum"), oos=("is_oos", "sum"),
                     disc=("discount_pct", "mean"), upr=("unit_price_regular", "mean")).reset_index()
    a_now, a_prev = agg(cur), agg(prev)
    cat_now = cur.groupby(["retailer_key", "category"]).agg(c_skus=("product_key", "count"), c_promo=("is_promo_int", "sum"), c_upr=("unit_price_regular", "mean")).reset_index()
    cat_prev = prev.groupby(["retailer_key", "category"]).agg(p_c_upr=("unit_price_regular", "mean")).reset_index()
    m = (a_now.merge(a_prev, on=["retailer_key", "retailer", "category", "brand"], how="left", suffixes=("", "_p"))
              .merge(cat_now, on=["retailer_key", "category"]).merge(cat_prev, on=["retailer_key", "category"], how="left"))
    m["share"] = m.promo / m.skus
    m["share_p"] = m.promo_p / m.skus_p
    m["idx"] = m.upr / m.c_upr * 100
    m["idx_p"] = m.upr_p / m.p_c_upr * 100
    m = m[m.brand != "(bez zīmola)"]

    # R1 promo wave / R2 promo ended
    for _, r in m[(m.skus >= 5) & m.share_p.notna()].iterrows():
        d = r.share - r.share_p
        if d >= 0.30 and r.promo >= 5:
            sev = "High" if r.share >= 0.6 else "Medium"
            add(wk, sev, "Promotion", "Brand", r.retailer_key, r.category, r.brand, None,
                f"{r.brand}: {int(r.promo)} SKU akcijā {r.retailer} ({r.category})",
                f"{r.brand} akcijā ir {int(r.promo)} no {int(r.skus)} SKU ({pct(r.share)}, iepriekš {pct(r.share_p)}), vidējā atlaide {pct(r.disc or 0)}. Kategorijā akcijā {pct(r.c_promo / r.c_skus)}.",
                "Pārskatiet savu akciju plānu šim tīklam un kategorijai.", "Promotions", 80 + d * 20 + r.skus / 10,
                dict(zimols=r.brand, tirgotajs=r.retailer, kategorija=r.category, sku_akcija=int(r.promo), sku_kopa=int(r.skus), akciju_ipatsvars=pct(r.share), ieprieks=pct(r.share_p), videja_atlaide=pct(r.disc or 0)))
        elif d <= -0.30 and r.promo_p >= 5:
            add(wk, "Info", "Promotion", "Brand", r.retailer_key, r.category, r.brand, None,
                f"{r.brand} akcija beigusies {r.retailer}",
                f"{r.brand} akciju īpatsvars kategorijā {r.category} samazinājās no {pct(r.share_p)} līdz {pct(r.share)} ({int(r.promo_p)} → {int(r.promo)} SKU).",
                "Nākamnedēļ mazāks šī zīmola akciju spiediens.", "Promotions", 40 + abs(d) * 20,
                dict(zimols=r.brand, tirgotajs=r.retailer, kategorija=r.category, akciju_ipatsvars=pct(r.share), ieprieks=pct(r.share_p)))
        # R9 price index move
        if pd.notna(r.idx) and pd.notna(r.idx_p) and abs(r.idx - r.idx_p) >= 5 and r.skus >= 5:
            add(wk, "Info", "Price", "Brand", r.retailer_key, r.category, r.brand, None,
                f"{r.brand} cenu indekss {r.idx_p:.0f} → {r.idx:.0f} ({r.retailer})",
                f"{r.brand} vidējā regulārā cena par kg kategorijā {r.category} pret kategorijas vidējo mainījās no {r.idx_p:.0f} uz {r.idx:.0f} (100 = kategorijas vidējā).",
                "", "Price", 35 + abs(r.idx - r.idx_p),
                dict(zimols=r.brand, tirgotajs=r.retailer, kategorija=r.category, indekss=round(r.idx), ieprieks=round(r.idx_p)))
        # R8 OOS
        if r.oos >= 3 and r.oos / r.skus >= 0.10:
            add(wk, "Medium", "Availability", "Brand", r.retailer_key, r.category, r.brand, None,
                f"{int(r.oos)} {r.brand} SKU nav pieejami {r.retailer}",
                f"Šonedēļ nav pieejami {int(r.oos)} no {int(r.skus)} {r.brand} SKU kategorijā {r.category} ({pct(r.oos / r.skus)}).",
                "Pārbaudiet piegādes šim tīklam.", "Assortment", 55 + r.oos,
                dict(zimols=r.brand, tirgotajs=r.retailer, kategorija=r.category, nav_pieejami=int(r.oos), sku_kopa=int(r.skus)))

    # R3 assortment changes
    new = cur[cur.is_new_listing == True].groupby(["retailer_key", "retailer", "category", "brand"]).product_name.apply(list).reset_index()
    for _, r in new.iterrows():
        if len(r.product_name) >= 3 and r.brand != "(bez zīmola)":
            add(wk, "Info", "Assortment", "Brand", r.retailer_key, r.category, r.brand, None,
                f"{r.brand}: {len(r.product_name)} jauni SKU {r.retailer}",
                f"Jauni: {', '.join(r.product_name[:3])}{' …' if len(r.product_name) > 3 else ''}.", "", "Assortment", 30 + len(r.product_name),
                dict(zimols=r.brand, tirgotajs=r.retailer, kategorija=r.category, jauni_sku=r.product_name[:6]))
    gone = dl[dl.week_start == wk].groupby(["retailer_key", "retailer", "category", "brand"]).product_name.apply(list).reset_index()
    for _, r in gone.iterrows():
        if len(r.product_name) >= 2 and r.brand != "(bez zīmola)":
            add(wk, "Medium", "Assortment", "Brand", r.retailer_key, r.category, r.brand, None,
                f"{r.brand}: {len(r.product_name)} SKU izņemti no {r.retailer}",
                f"Šonedēļ pazuda: {', '.join(r.product_name[:3])}{' …' if len(r.product_name) > 3 else ''}.",
                "Iespējama plaukta vieta citiem zīmoliem.", "Assortment", 50 + len(r.product_name) * 3,
                dict(zimols=r.brand, tirgotajs=r.retailer, kategorija=r.category, iznemti=r.product_name[:6]))

    # R4 regular price changes (product) and price-up + promo in the same week
    pc = cur[cur.regular_price_change_pct.notna()]
    for _, r in pc[pc.regular_price_change_pct.abs() >= 0.10].sort_values("regular_price_change_pct", key=abs, ascending=False).head(60).iterrows():
        up = r.regular_price_change_pct > 0
        both = up and r.promo_started
        add(wk, "Medium" if both else "Info", "Price", "Product", r.retailer_key, r.category, r.brand, r.product_key,
            f"{r.product_name}: regulārā cena {'+' if up else '−'}{abs(r.regular_price_change_pct)*100:.0f} % ({r.retailer})",
            f"Regulārā cena {eur(r.prev_shelf_price)} → {eur(r.shelf_price)}" + (f", tajā pašā nedēļā sākta akcija par {eur(r.promo_price)}." if both and pd.notna(r.promo_price) else "."),
            "Vērts pārbaudīt atbilstību Omnibus cenu samazinājuma prasībām." if both else "", "Price", (60 if both else 30) + abs(r.regular_price_change_pct) * 50,
            dict(produkts=r.product_name, zimols=r.brand, tirgotajs=r.retailer, iepriekseja_cena=eur(r.prev_shelf_price), jauna_cena=eur(r.shelf_price), akcijas_cena=eur(r.promo_price) if pd.notna(r.promo_price) else None, akcija_ta_pasa_nedela=bool(both)))

    # R6 LV vs LT brand gap
    lw = lvlt[lvlt.week_start == wk]
    if not lw.empty:
        mkt = lw.gap_pct.mean()
        for brand, g in lw.groupby("brand"):
            if len(g) >= 5 and abs(g.gap_pct.mean()) >= 0.10 and brand != "(bez zīmola)":
                gp = g.gap_pct.mean()
                add(wk, "Medium", "Cross-market", "Brand", None, None, brand, None,
                    f"{brand} Latvijā par {abs(gp)*100:.0f} % {'dārgāks' if gp > 0 else 'lētāks'} nekā Lietuvā",
                    f"Rimi abās valstīs pārdod {len(g)} {brand} SKU; LV plaukta cenas vidēji {gp*100:+.1f} % pret LT. Tirgus vidējā starpība: {mkt*100:+.1f} %.",
                    "", "LV vs LT", 45 + abs(gp) * 50, dict(zimols=brand, kopigi_sku=len(g), starpiba=f"{gp*100:+.1f} %", tirgus_starpiba=f"{mkt*100:+.1f} %"))

    # R7 same product, different retailers in one country
    mm = match.merge(cur[["product_key", "retailer", "shelf_price", "product_name", "brand", "category", "retailer_key"]], on="product_key")
    r7 = []
    for mid, g in mm.groupby("match_id"):
        if len(g) < 2 or g.shelf_price.min() <= 0:
            continue
        hi, lo = g.loc[g.shelf_price.idxmax()], g.loc[g.shelf_price.idxmin()]
        ratio = hi.shelf_price / lo.shelf_price - 1
        # > +80% is almost always a pack-size mismatch, not a real price gap
        if 0.20 <= ratio <= 0.80:
            r7.append((ratio, hi, lo))
    for ratio, hi, lo in sorted(r7, key=lambda x: -x[0])[:80]:
        if True:
            add(wk, "High" if ratio >= 0.35 else "Medium", "Price", "Product", hi.retailer_key, hi.category, hi.brand, hi.product_key,
                f"{hi.product_name}: {hi.retailer} par {ratio*100:.0f} % dārgāk nekā {lo.retailer}",
                f"Tā pati prece: regulārā cena {eur(hi.shelf_price)} {hi.retailer} pret {eur(lo.shelf_price)} {lo.retailer}.",
                f"Apspriediet cenu starpību ar {hi.retailer} KAM.", "Product detail", 55 + ratio * 60,
                dict(produkts=hi.product_name, zimols=hi.brand, dargaks_tirgotajs=hi.retailer, cena=eur(hi.shelf_price), letaks_tirgotajs=lo.retailer, cena_letakajam=eur(lo.shelf_price)))

ins = pd.DataFrame(insights)
print("rule insights:", len(ins))
print(ins.groupby(["week_start", "severity"]).size())

# METADATA ********************

# META {
# META   "language": "python",
# META   "language_group": "synapse_pyspark"
# META }

# CELL ********************

# %% CELL  AI phrasing (Fabric AI functions); falls back to the rule text on any error
ins["title"], ins["text"], ins["action"], ins["generated_by"] = ins.rule_title, ins.rule_text, ins.rule_action, "rules"
ai_status = "not used"

def spark_ai(pdf, prompt, out_col):
    """PySpark AI functions (no extra packages on Fabric Runtime 2.0). Returns {row_id: text}."""
    import synapse.ml.spark.aifunc as aifunc
    aifunc.default_conf.set_deployment_name("gpt-5-mini")
    aifunc.default_conf.set_reasoning_effort("low")
    aifunc.default_conf.reset_temperature()
    sdf_in = spark.createDataFrame(pdf.astype(str))
    res = sdf_in.ai.generate_response(prompt=prompt, is_prompt_template=True, output_col=out_col)
    return {r["row_id"]: r[out_col] for r in res.select("row_id", out_col).collect()}

if USE_AI and len(ins):
    try:
        sel = ins.sort_values("priority", ascending=False).groupby("week_start").head(AI_MAX_INSIGHTS).copy()
        sel["facts_txt"] = sel.facts.astype(str)
        sel["draft"] = sel.rule_title + " — " + sel.rule_text
        sel["row_id"] = sel.index.astype(str)
        prompt = ("Tu raksti īsus mazumtirdzniecības plaukta secinājumus pārtikas ražotāja klientu vadītājam (KAM) Baltijā. "
                  "Raksti TIKAI latviešu valodā, lieto tikai dotos faktus, saglabā visus skaitļus tieši tādus, kā dots, bez minējumiem. "
                  "Zīmolu, produktu un tīklu nosaukumus nemaini. "
                  "Atgriez tieši trīs daļas, atdalītas ar ' ||| ': virsraksts (līdz 12 vārdiem), viens vai divi teikumi (līdz 45 vārdiem) "
                  "un konkrēta ieteicamā rīcība (līdz 14 vārdiem vai 'nav').\nMelnraksts: {draft}\nFakti: {facts_txt}")
        outmap = spark_ai(sel[["row_id", "draft", "facts_txt"]], prompt, "ai_out")
        def split(o):
            p = [x.strip() for x in str(o).split("|||")]
            return p if len(p) == 3 and all(p[:2]) else None
        ok = 0
        for idx in sel.index:
            p = split(outmap.get(str(idx)))
            if p:
                ins.at[idx, "title"], ins.at[idx, "text"] = p[0], p[1]
                ins.at[idx, "action"] = "" if p[2].lower().strip(" .").startswith(("nav", "none")) else p[2]
                ins.at[idx, "generated_by"] = "ai"
                ok += 1
        ai_status = f"ai ok {ok}/{len(sel)}"
    except Exception as e:
        ai_status = f"ai failed: {type(e).__name__}: {str(e)[:300]}"
print(ai_status)

# METADATA ********************

# META {
# META   "language": "python",
# META   "language_group": "synapse_pyspark"
# META }

# CELL ********************

# %% CELL  Persist insights
sev_rank = {"High": 1, "Medium": 2, "Info": 3}
ins["severity_rank"] = ins.severity.map(sev_rank)
ins["created_utc"] = dt.datetime.utcnow()
out = ins[["insight_id", "week_start", "severity", "severity_rank", "insight_type", "scope_level", "retailer_key", "category", "brand",
           "product_key", "title", "text", "action", "target_page", "priority", "generated_by", "created_utc"]].copy()
out["priority"] = out.priority.astype(float)
skmap = spark.table(f"{S}.dim_product").select("product_key", "product_sk").toPandas()
out = out.merge(skmap, on="product_key", how="left")
out["product_sk"] = out.product_sk.astype("Int64").astype(object).where(out.product_sk.notna(), None)
sdf = spark.createDataFrame(out.astype({"retailer_key": "object", "category": "object", "product_key": "object", "brand": "object"}).where(pd.notna(out), None))
sdf = (sdf.withColumn("week_start", F.col("week_start").cast("date"))
          .withColumn("product_sk", F.col("product_sk").cast("long"))
          .withColumn("priority", F.col("priority").cast("decimal(18,4)")))
if spark.catalog.tableExists(f"{S}.fact_insight"):
    keep = spark.table(f"{S}.fact_insight").where(~F.col("week_start").isin([str(w) for w in target_weeks]))
    sdf = keep.unionByName(sdf, allowMissingColumns=True)
sdf.cache().count()
sdf.write.mode("overwrite").option("overwriteSchema", "true").saveAsTable(f"{S}.fact_insight")

# METADATA ********************

# META {
# META   "language": "python",
# META   "language_group": "synapse_pyspark"
# META }

# CELL ********************

# %% CELL  Weekly digest per brand (AI), template fallback
latest = max(target_weeks)
top_brands = (fs[(fs.week_start == latest) & (fs.brand != "(bez zīmola)")].groupby("brand").size().sort_values(ascending=False).head(AI_DIGEST_BRANDS).index.tolist())
cur = fs[fs.week_start == latest]
rows = []
for b in top_brands:
    bi = ins[(ins.week_start == latest) & (ins.brand == b)].sort_values(["severity_rank", "priority"], ascending=[True, False]).head(6)
    stats = cur[cur.brand == b].groupby("retailer").agg(skus=("product_key", "count"), promo=("is_promo_int", "sum"), oos=("is_oos", "sum")).reset_index()
    stat_txt = "; ".join(f"{r.retailer}: {r.skus} SKU, {r.promo} akcijā, {r.oos} nav pieejami" for r in stats.itertuples())
    ins_txt = " | ".join(bi.title + ": " + bi.text) if len(bi) else "būtisku izmaiņu nav"
    rows.append(dict(week_start=latest, brand=b, stats=stat_txt, top=ins_txt,
                     digest_text=f"{b} šonedēļ — {stat_txt}. " + (f"Galvenais signāls: {bi.iloc[0].title}." if len(bi) else "Pret iepriekšējo nedēļu būtisku izmaiņu nav."),
                     n_high=int((bi.severity == "High").sum()), n_insights=int(len(ins[(ins.week_start == latest) & (ins.brand == b)])), generated_by="rules"))
dg = pd.DataFrame(rows)
digest_status = "not used"
if USE_AI and len(dg):
    try:
        dprompt = ("Uzraksti nedēļas plaukta kopsavilkumu latviešu valodā (līdz 70 vārdiem, bez aizzīmēm) zīmola {brand} klientu vadītājam "
                   "Baltijas e-pārtikas tirgū. Sāc ar svarīgāko izmaiņu. Lieto TIKAI šos faktus un saglabā skaitļus precīzi.\n"
                   "Plaukta stāvoklis: {stats}\nSignāli: {top}")
        dg["row_id"] = dg.index.astype(str)
        dmap = spark_ai(dg[["row_id", "brand", "stats", "top"]], dprompt, "ai")
        dg["ai"] = [dmap.get(str(i)) for i in dg.index]
        good = dg.ai.notna() & (dg.ai.astype(str).str.len() > 40)
        dg.loc[good, "digest_text"] = dg.loc[good, "ai"].astype(str).str.strip()
        dg.loc[good, "generated_by"] = "ai"
        digest_status = f"ai ok {int(good.sum())}/{len(dg)}"
    except Exception as e:
        digest_status = f"ai failed: {type(e).__name__}: {str(e)[:300]}"
print(digest_status)
dsdf = spark.createDataFrame(dg[["week_start", "brand", "digest_text", "n_high", "n_insights", "generated_by"]])
dsdf = dsdf.withColumn("week_start", F.col("week_start").cast("date")).withColumn("created_utc", F.current_timestamp())
if spark.catalog.tableExists(f"{S}.fact_digest"):
    dsdf = spark.table(f"{S}.fact_digest").where(F.col("week_start") != F.lit(str(latest))).unionByName(dsdf, allowMissingColumns=True)
dsdf.cache().count()
dsdf.write.mode("overwrite").option("overwriteSchema", "true").saveAsTable(f"{S}.fact_digest")

# METADATA ********************

# META {
# META   "language": "python",
# META   "language_group": "synapse_pyspark"
# META }

# CELL ********************

# %% CELL  Run log
log = spark.createDataFrame([(dt.datetime.utcnow(), str(latest), len(ins), ai_status, digest_status)], "run_utc timestamp, latest_week string, insights long, ai_status string, digest_status string")
log.write.mode("append").saveAsTable(f"{S}.log_insight_run")
print(ai_status, "|", digest_status)

# METADATA ********************

# META {
# META   "language": "python",
# META   "language_group": "synapse_pyspark"
# META }
