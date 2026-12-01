# Dizaina uzdevums: ShelfWatch Baltics — hi-fi makets

**Kam:** dizaina aģentam.
**Rezultāts:** augstas detalizācijas (hi-fi) makets 7 ekrāniem + komponentu specifikācija. Pēc tam tas tiks pārnests uz Power BI atskaiti (PBIR), kas būs iebūvēta Fabric lietotnē.
**Valoda saskarnē:** angļu (produkts paredzēts klientiem LV un LT). Skaitļu formāts: `€ 2.38`, `16.6 €/kg`, `+3.2 %`.

---

## 1. Konteksts

ShelfWatch Baltics ir B2B pakalpojums **pārtikas ražotājiem un izplatītājiem**. Katru nedēļu (piektdienā) robots nolasa Baltijas e-veikalu cenas, akcijas un pieejamību:

| Tirgotājs | Valsts | SKU nedēļā | Kategorijas |
|---|---|---|---|
| Rimi | LV | ~3 000 | saldumi un uzkodas, iepakota pārtika, maize un konditoreja, dzērieni |
| Barbora | LV | ~3 500 | bakaleja (saldumi, konservi, garšvielas, mērces, uzkodas), sulas, konditoreja |
| Rimi | LT | ~1 600 | saldumi un uzkodas, maize |
| Barbora | LT | ~1 750 | saldumi, čipsi, cepumi, rieksti |
| IKI | LT | ~1 250 | saldumi un uzkodas |

Vēsture: 77–81 nedēļa (no 2025. g. maija). Nav pārdošanas apjomu un nav pozīcijas lapā. Ir cena, akcijas cena, akcijas veids, cena par kg/l, pieejamība, zīmols, ražotājs, izcelsmes valsts un produkta attēla URL.

**Lietotāji:**
- **Key Account Manager** (galvenais): "Vai mani produkti šonedēļ ir pareizi pozicionēti pret konkurentiem katrā tīklā?" Atver rīku pirmdienas rītā, 5 minūtes.
- **Trade/Category Marketing Manager:** akciju plānošana, konkurentu akciju ritms, cenu indeksi.
- **Sales Director:** viens skats ar svarīgāko un AI kopsavilkumu, ko pārsūtīt tālāk.

**Mērķis maketam:** to izmantos **pārdošanas prezentācijās** potenciālajiem klientiem. Tam jāizskatās premium, uzticami un "gatavi lietošanai", nevis kā iekšēja atskaite.

---

## 2. Dizaina principi

1. **"So what" vispirms.** Katra ekrāna augšā ir AI secinājums teksta veidā, tikai pēc tam diagrammas.
2. **Mans pret konkurentiem.** Klienta zīmols vienmēr ir izcelts ar akcenta krāsu, konkurenti ir neitrālos toņos, kategorijas vidējais ir pelēka atskaites līnija.
3. **Izmaiņas pret iepriekšējo nedēļu** ir redzamas pie katra KPI (▲▼, krāsa, vērtība).
4. **Mazāk ir vairāk:** ne vairāk kā 6–8 vizuāļi vienā lapā.
5. **Tirgotāju logo un firmas krāsas neizmantot.** Tirgotājus apzīmē ar teksta nosaukumu un neitrālu kategorisku paleti.
6. **Gaišā tēma** ir galvenā. Tumšo tēmu var piedāvāt kā variantu, bet tā nav obligāta.

---

## 3. Tehniskie ierobežojumi (obligāti)

Makets tiks pārbūvēts Power BI, tāpēc:
- **Kanvas: 1920 × 1080 px** katrai lapai (16:9). Režģis: 12 kolonnas, 24 px gutters, 32 px malas.
- Izmantot tikai vizuāļus, kas ir Power BI pamatkomplektā: KPI kartītes (card / new card), līniju un stabiņu diagrammas, joslu diagrammas, scatter, matrica ar nosacīto formatējumu (heatmap), tabula ar attēliem un datu joslām, slicers (dropdown, chiclet / pogas), teksta kartīte (AI insight). Bez kartēm, bez 3D, bez Sankey.
- **AI insight panelis** Power BI pusē būs tabula vai kartīte ar iepriekš ģenerētu tekstu: virsraksts, 1–3 teikumi, nopietnības birka, saite uz preci. Nav nepieciešams čats Power BI lapā, bet lietotnes čaulā (sk. 4.0) drīkst būt "Ask AI" poga.
- Katram vizuālim norādīt: **nosaukumu, tipu, x/y/platumu/augstumu pikseļos, laukus/mērus** (no 5. sadaļas). Tas ir obligāti, jo izkārtojumu pārnesīs uz PBIR.
- Kontrasts atbilstoši WCAG AA. Krāsa nedrīkst būt vienīgais nozīmes nesējs (▲▼ ikonas + krāsa).

---

## 4. Ekrāni

### 4.0 Lietotnes čaula (visiem ekrāniem)
- Kreisā navigācija (72–240 px, sakļaujama): Overview, Price, Promotions, Assortment & Availability, LV vs LT, Product detail, AI Insights.
- Augšējā filtru josla: **Week** (noklusējums: pēdējā, "W48 2026 · 26 Nov"), **Country** (LV/LT), **Retailer** (multi), **Category** (hierarhija), **My brands** (rāda klienta zīmolus), **Competitor set** (izvēlēti konkurenti).
- Labajā augšējā stūrī: "Last update: 26 Nov 2026 22:03", klienta logotipa vieta, poga "Ask AI".

### 4.1 Overview — "Weekly Shelf Pulse"
- **AI kopsavilkums (augšā, visā platumā):** 3–5 svarīgākie šīs nedēļas insights ar nopietnības birkām.
- **KPI kartītes (6), "Mans" pret iepriekšējo nedēļu:**
  Listed SKUs · Share of Assortment · Promo share (mans pret kategoriju) · Avg discount depth · Price Index vs Category · OOS rate.
- **Matrica Retailer × KPI** (rindas: 5 tirgotāji, kolonnas: KPI), heatmap formatējums.
- **Promo share trend:** 12 nedēļas, mans pret top 3 konkurentiem.
- **"Biggest moves this week":** saraksts ar 5 SKU (attēls, nosaukums, tirgotājs, izmaiņa).

### 4.2 Price positioning
- Scatter: **cena par kg (y) pret SKU skaitu / zīmolu** vai "price ladder" pa zīmoliem: katrs SKU ir punkts, mans zīmols izcelts, kategorijas mediāna ir līnija.
- Joslu diagramma: **Price Index vs Category** pa tirgotājiem (100 = kategorijas vidējais).
- Līniju diagramma: vid. cena par kg 26 nedēļās, mans pret konkurentiem.
- Tabula **Price changes this week:** SKU, tirgotājs, vecā cena → jaunā cena, % izmaiņa, 30 dienu zemākā cena.

### 4.3 Promotions
- **Promo kalendārs (heatmap):** rindas ir zīmoli, kolonnas ir pēdējās 12 nedēļas, vērtība ir % SKU akcijā. Šis ir galvenais pārdošanas vizuālis, tam jāizskatās iespaidīgi.
- **Promo type mix:** 100 % stabiņš pa tirgotājiem (Loyalty card / Standard / Multi-buy).
- **Discount depth distribution:** histogramma vai box pa zīmoliem.
- **Competitor promo alerts:** saraksts "Konkurents X uzsāka akciju Y tirgotājā, mans zīmols nav akcijā".

### 4.4 Assortment & Availability
- Listed SKUs pa tirgotājiem (mans pret konkurentiem), Share of Assortment.
- New listings / Delistings šonedēļ (2 saraksti ar attēliem).
- OOS rate trend + OOS SKU saraksts.
- Matrica: SKU × tirgotājs (✓ / — / OOS): kur katra prece ir sarakstā.

### 4.5 LV vs LT (Rimi)
- KPI: kopīgie SKU (747), vid. cenu atšķirība LV pret LT, % SKU dārgāki LV.
- Scatter: cena LV (x) pret cenu LT (y), diagonāle ir "vienāda cena", mans zīmols izcelts.
- Tabula: lielākās atšķirības (SKU, LV cena, LT cena, Δ %, akcija LV/LT).

### 4.6 Product detail (drill-through no jebkura SKU)
- Galvene: attēls, nosaukums, zīmols, ražotājs, izcelsme, svars.
- Cenas vēsture 52 nedēļās pa tirgotājiem. Akciju nedēļas atzīmētas ar iekrāsotu fonu vai marķieriem, 30 dienu zemākā cena ir pārtraukta līnija.
- KPI: pašreizējā cena, cena par kg, akcijas statuss un veids, pieejamība, nedēļas akcijā no 12.
- **AI insight par preci.**
- Tuvākie konkurējošie SKU tajā pašā kategorijā un cenu segmentā.

### 4.7 AI Insights feed
- Saraksts ar kartītēm: filtrs pēc līmeņa (Category / Brand / Product), nopietnības, tipa (Price, Promo, Assortment, Availability, Cross-market) un tirgotāja.
- Katrai kartītei: ikona pēc tipa, virsraksts, teksts, birkas, datums, saite "Open product / Open category".
- Augšā: "Weekly digest" ar pogu "Copy / Send by e-mail" (tikai vizuāli).

---

## 5. Lauki un mēri (lieto nosaukumus maketā)

Dimensijas: `Week`, `Country`, `Retailer`, `Category L1/L2/L3`, `Brand`, `Manufacturer`, `Product`, `Product image`, `Is My Brand`, `Is Competitor`, `Promo type`.
Mēri: `Listed SKUs`, `Share of Assortment %`, `New Listings`, `Delistings`, `OOS Rate %`, `Shelf Price`, `Effective Price`, `Price per kg`, `Price Index vs Category`, `Price Index vs Competitor`, `Price Changes Up/Down`, `30d Lowest Price`, `Promo Share %`, `Promo Share of Voice %`, `Avg Discount Depth %`, `Promo Weeks (last 12)`, `LV vs LT Price Gap %`, `Δ vs Previous Week` (katram).
AI tabula: `Insight Title`, `Insight Text`, `Severity` (High/Medium/Info), `Insight Type`, `Scope Level`, `Recommended Action`.

---

## 6. Demo dati (reāli, 2026-11-26, kategorija "Chocolate", Latvija)

Klienta zīmols demo scenārijā: **LAIMA**. Konkurenti: **MILKA, PERGALE, KARL FAZER**.

| Retailer | Brand | Listed SKUs | Promo share | Avg price € | Price per kg € |
|---|---|---|---|---|---|
| Rimi LV | LAIMA | 58 | 50.0 % | 7.69 | 27.33 |
| Rimi LV | MILKA | 30 | 76.7 % | 3.76 | 26.89 |
| Rimi LV | PERGALE | 20 | 15.0 % | 5.05 | 17.99 |
| Rimi LV | KARL FAZER | 13 | 53.8 % | 5.13 | 35.00 |
| Rimi LV | RIMI (private label) | 21 | 4.8 % | 2.70 | 20.87 |
| Rimi LV | Category total | 378 | 34.9 % | 4.78 | 25.73 |
| Barbora LV | LAIMA | 30 | 0.0 % | 2.32 | 22.96 |
| Barbora LV | MILKA | 35 | 71.4 % | 2.38 | 16.60 |
| Barbora LV | PERGALE | 33 | 6.1 % | 2.52 | 22.63 |
| Barbora LV | KARL FAZER | 12 | 0.0 % | 3.56 | 24.05 |
| Barbora LV | Category total | 269 | 15.6 % | 2.15 | 21.81 |

Promo share Rimi LV pa nedēļām (promo kalendāram):

| Week | LAIMA | MILKA | PERGALE | KARL FAZER |
|---|---|---|---|---|
| 04 Sep | 47.5 | 24.0 | 28.6 | 78.6 |
| 11 Sep | 25.4 | 76.0 | 33.3 | 28.6 |
| 18 Sep | 57.6 | 92.0 | 61.9 | 78.6 |
| 25 Sep | 32.2 | 16.7 | 50.0 | 35.7 |
| 02 Oct | 32.2 | 13.0 | 50.0 | 35.7 |
| 09 Oct | 31.0 | 43.5 | 35.0 | 0.0 |
| 29 Oct | 37.9 | 31.8 | 52.2 | 71.4 |
| 05 Nov | 39.7 | 39.1 | 30.4 | 8.3 |
| 12 Nov | 44.1 | 55.2 | 13.0 | 15.4 |
| 19 Nov | 51.7 | 76.7 | 13.0 | 53.8 |
| 26 Nov | 50.0 | 76.7 | 15.0 | 53.8 |

AI insights paraugi (izmantot maketā):
- **High · Promo · Barbora LV:** "MILKA has 71% of its chocolate range on promotion at Barbora LV, while LAIMA has none. LAIMA's promo share of voice in the category is 0%."
- **Medium · Price · Rimi LV:** "LAIMA's price per kg is 6% above the category average (index 106), while MILKA is at 105 with 77% of SKUs on promotion."
- **Info · Assortment · Rimi LV:** "Rimi private label holds 21 chocolate SKUs at an average 20.87 €/kg, 24% below LAIMA."
- **Medium · Cross-market:** "Twix Xtra 75g costs €1.29 in Rimi LV and €1.49 in Rimi LT (+16%)."

Produkta piemēri (product detail / saraksti): "Želejas konfektes Haribo TropiFrutti 175g" — €2.85 → €1.89 (MansRimi), 16.29 €/kg; "Majonēze HELLMANNS Original 76% 405ml" — Barbora €4.59 → €2.59 (−44%, loyalty card).

---

## 7. Gaidāmais rezultāts

1. **7 ekrāni** 1920 × 1080 px (PNG + rediģējams avots: Figma, HTML vai cits).
2. **Izkārtojuma specifikācija:** katram ekrānam tabula — vizuāļa nosaukums, Power BI vizuāļa tips, x, y, w, h, lauki/mēri.
3. **Dizaina žetoni (tokens):** krāsas (fons, virsma, teksts, akcents "mans zīmols", 4–6 konkurentu toņi, pozitīvs/negatīvs/neitrāls, nopietnības birkas), tipogrāfija (fonts, kas pieejams Power BI, piem., Segoe UI), atstarpes, stūru rādiuss, ēnas. Formātā, ko var pārvērst Power BI tēmas JSON.
4. **Komponenti:** KPI kartīte (ar Δ un sparkline), AI insight kartīte (3 nopietnības līmeņi), produkta rinda ar attēlu, filtru josla, tukšais stāvoklis ("No data for this selection").
5. **Viens "hero" slaids pārdošanai:** Overview ekrāns uz neitrāla fona / ierīces rāmī.
