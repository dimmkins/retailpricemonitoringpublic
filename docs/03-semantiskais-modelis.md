# ShelfWatch — semantiskais modelis un lietotne

## Kas kur atrodas (darba vieta "Retail Price monitoring")

| Elements | Vienums | Repo |
|---|---|---|
| Datu slānis | Lakehouse `RetailPriceLH` (shēma `sw`) | — |
| Build | Notebook `nb_sw_01_build` (beigās ķēdē palaiž insights) | `fabric/notebooks/nb_sw_01_build.py` |
| AI insights | Notebook `nb_sw_02_insights` (noteikumi + PySpark AI functions, gpt-5-mini, latviski) | `fabric/notebooks/nb_sw_02_insights.py` |
| Semantiskais modelis | `ShelfWatch` (Direct Lake, TMDL) | `fabric/semantic-model/` (ģenerē `build_tmdl.py`) |
| Fabric lietotne | Rayfin AppBackend `shelfwatch` | `app/shelfwatch/` |
| Izvietošana | `fabric/deploy/fabric_nb.py`, `fabric_sm.py`; lietotnei `npx rayfin up` | |

Lietotnes saskarne ir latviešu valodā; kategorijas un akciju veidi datos ir latviski; AI secinājumi un nedēļas kopsavilkumi tiek ģenerēti latviski.

Datu kvalitātes noteikumi build notebook: Rimi LT dublikāti noņemti (garākais kategorijas ceļš), regulārās cenas izmaiņas > +80 % / < −60 % uzskatītas par anomālijām, multipakas netiek sasaistītas starp tīkliem, starpības > 80 % netiek ziņotas kā insights.

**Modelis:** `ShelfWatch` (Direct Lake), darba vieta "Retail Price monitoring", avots lakehouse `RetailPriceLH`, shēma `sw`.

## Datu plūsma

```
SampleDWH MI (SQL DB) ──shortcut──► RetailPriceLH.dbo.Retail_*            (bronze, 5 tabulas)
        nb_sw_01_build    ──► sw.silver_price_weekly                         (silver: vienots formāts)
                          ──► sw.dim_* / sw.fact_* / sw.bridge_product_match (gold)
        nb_sw_02_insights ──► sw.fact_insight, sw.fact_digest                (AI insights)
ShelfWatch semantiskais modelis (Direct Lake) ──► Rayfin Fabric lietotne (React, DAX vaicājumi)
```

## Tabulas

| Modelī | Lakehouse | Grauds | Piezīmes |
|---|---|---|---|
| Product | sw.dim_product | 1 rinda = produkts tīklā | zīmols normalizēts; IKI zīmols no nosaukuma; standarta kategorija (EN) |
| Retailer | sw.dim_retailer | 5 tīkli | |
| Week | sw.dim_week | ISO nedēļa (pirmdiena) | `Is Latest`, `Weeks Ago` |
| Shelf | sw.fact_shelf | produkts × nedēļa | 1 momentuzņēmums/nedēļā (pēdējais), dublikāti noņemti |
| Delisting | sw.fact_delisting | produkts × nedēļa, kad pazuda | |
| LV LT Price | sw.fact_lvlt | Rimi produkta ID × nedēļa | LV pret LT cenas |
| Product Match | sw.bridge_product_match | produkts → match_id | tā pati prece dažādos tīklos vienā valstī (zīmols + izmērs + nosaukuma vārdi) |
| Insight | sw.fact_insight | insight | noteikumi + Fabric AI formulējums |
| Digest | sw.fact_digest | zīmols × nedēļa | AI nedēļas kopsavilkums |

Relācijas (viens pret daudziem, viens virziens): Shelf → Product, Retailer, Week; Delisting → Product, Retailer, Week; LV LT Price → Product (LV), Week; Product Match → Product; Insight → Week; Digest → Week.

"Mans zīmols" un konkurentu kopa netiek glabāta modelī: lietotne to padod DAX vaicājumos (`TREATAS`), tāpēc viens modelis kalpo visiem klientiem.

## Galvenie mēri (tabula Shelf)

| Mērs | Definīcija |
|---|---|
| Listed SKUs | rindu skaits Shelf (izvēlētajā nedēļā) |
| Promo SKUs / Promo Share % | SKU akcijā / Listed SKUs |
| Share of Assortment % | Listed SKUs / kategorijas Listed SKUs (visi zīmoli) |
| Promo Share of Voice % | Promo SKUs / kategorijas Promo SKUs |
| Avg Discount Depth % | vid. (1 − akcijas cena / plaukta cena) akcijas SKU |
| Avg Regular Price per kg | vid. regulārā vienības cena |
| Price Index vs Category | zīmola €/kg ÷ kategorijas €/kg × 100 |
| OOS Rate % | nav noliktavā / Listed SKUs |
| New Listings, Delistings | pret iepriekšējo tīkla nedēļu |
| Price Increases / Decreases | regulārās cenas izmaiņas pret iepriekšējo nedēļu |
| … PW | tas pats iepriekšējā nedēļā (delta KPI kartītēm) |
| Shared SKUs, Avg LV Price Gap % | LV LT Price |
| Insights, High Insights | Insight |
