# Retail Shelf Monitor — produkta koncepcija un KPI katalogs

> Darba nosaukums: **ShelfWatch Baltics** (aizvietojams).
> Datu avots: Fabric SQL DB `SampleDWH MI` → `dbo.Retail_Rimi`, `Retail_Rimi_LT`, `Retail_Barbora`, `Retail_Barbora_LT`, `Retail_IKI_LT`.
> Datu stāvoklis: 2026-11-26, 77–81 iknedēļas momentuzņēmumi kopš 2025. g. maija/jūnija.

## 1. Vērtības piedāvājums

**Kam:** pārtikas ražotājiem un izplatītājiem Baltijā (Key Account Manager, Trade/Category Marketing, Sales Director).

**Kāda problēma:** ražotājs nezina, kā viņa produkti tieši šonedēļ izskatās tirgotāja e-veikalā salīdzinājumā ar konkurentiem: cena, akcijas, pieejamība, sortiments. Šobrīd to pārbauda ar rokām vai pērk dārgus starptautiskus "digital shelf" rīkus.

**Ko dodam:** katru nedēļu automātisks pārskats par Rimi LV/LT, Barbora LV/LT un IKI LT:
1. **Cenu pozicionēšana:** mana cena un cena par kg/l pret konkurentiem un kategorijas vidējo.
2. **Akciju monitorings:** kas, kur un ar kādu atlaidi ir akcijā, ieskaitot lojalitātes kartes un "2 un vairāk" akcijas.
3. **Sortiments un pieejamība:** cik manu SKU ir sarakstā, kuri pazuda vai parādījās, kas ir out of stock.
4. **Starpvalstu un starptirgotāju salīdzinājums:** tā pati prece Rimi LV pret Rimi LT (747 kopīgi produktu ID).
5. **AI insights:** katrai nolasīšanai teksta secinājumi kategorijas un preces līmenī ("Milka šonedēļ akcijā 77 % SKU Rimi LV, Laima 50 %").

**Pārdošanas argumenti demo laikā:**
- reāli dati no 5 tirgotāju veikaliem, 1,5 gadu vēsture, katru nedēļu;
- "Kāpēc mana prece nav akcijā, kad konkurenta ir?" — atbilde vienā ekrānā;
- AI teksts, ko KAM var uzreiz pārsūtīt vadībai;
- piemērs no reāliem datiem: Laima Rimi LV ir akcijā 50 % SKU, bet Barbora LV 0 %; Milka abos tīklos 71–77 %.

## 2. Analīzes un KPI

Apzīmējumi: **Mans** = klienta zīmoli/ražotājs (konfigurējams), **Konkurenti** = izvēlēti zīmoli, **Kategorija** = visi SKU kategorijā. Grauds: nedēļa × tirgotājs × valsts × kategorija × zīmols × SKU.

### 2.1 Sortiments un pieejamība
| KPI | Definīcija | Datu pieejamība |
|---|---|---|
| Listed SKUs | Unikālu SKU skaits nedēļā | ✅ visi |
| Share of Assortment | Mani SKU / kategorijas SKU | ✅ visi |
| New listings / Delistings | SKU, kas parādījās / pazuda pret iepriekšējo nedēļu | ✅ visi |
| OOS rate | SKU ar statusu "nav pieejams" / listed SKUs | ✅ Rimi `AvailabilityStatus`, Barbora `Status`; ⚠️ IKI tikai pieejamās preces (`isInStock` vienmēr 1) |
| Weeks listed | Cik nedēļas no N SKU bija sarakstā (stabilitāte) | ✅ |

### 2.2 Cenas
| KPI | Definīcija | Datu pieejamība |
|---|---|---|
| Shelf price | Regulārā cena | ✅ |
| Effective price | Akcijas cena, ja ir, citādi regulārā | ✅ |
| Price per kg/l | Salīdzināmā vienības cena | ✅ Barbora `ComparativeUnitPrice`; Rimi `PricePerUnit` (teksts, jāparsē); IKI `actualPrice / ConversionToKG` |
| Price Index vs Category | Mana vid. cena par kg / kategorijas vid. cena par kg × 100 | ✅ |
| Price Index vs Competitor | Mana / konkrēta konkurenta cena par kg × 100 | ✅ |
| Price changes WoW | SKU skaits ar regulārās cenas kāpumu/kritumu, vid. % izmaiņas | ✅ (vēsture) |
| 30-day lowest price | Zemākā cena 30 dienās (Omnibus) | ✅ aprēķins no vēstures; IKI arī `lastMonthLowestPrice` |
| LV vs LT price gap | Rimi LV pret Rimi LT tam pašam `ProductID` | ✅ 747 kopīgi SKU |
| Cross-retailer gap | Tā pati prece Rimi pret Barbora | ⚠️ nav EAN, vajag produktu sasaisti (nosaukums + zīmols + svars, AI palīdzība) — 2. fāze |

### 2.3 Akcijas
| KPI | Definīcija | Datu pieejamība |
|---|---|---|
| Promo share | Mani SKU akcijā / mani listed SKUs | ✅ |
| Promo share of voice | Mani SKU akcijā / visi kategorijas SKU akcijā | ✅ |
| Avg discount depth | Vid. (1 − akcijas cena / regulārā cena) | ✅ |
| Promo type mix | Lojalitātes karte / standarta / multi-buy (2+, XForY) | ✅ Rimi `PriceLabelText`; Barbora `LoyaltyCardRequired`, `PromotionType`; IKI `loyaltyPrice`, `promo_*` |
| Promo frequency | Cik nedēļas no pēdējām 12 SKU/zīmols bija akcijā | ✅ |
| Competitor promo alert | Konkurents uzsāka akciju kategorijā, kur mans nav | ✅ (noteikumi + AI) |

### 2.4 AI insights (katrai nolasīšanai)
Noteikumu dzinējs atrod būtiskas izmaiņas, un LLM tās noformulē:
- **Kategorijas līmenis:** akciju intensitātes maiņa, jauni zīmoli, cenu kustība, privātās preču zīmes (Rimi, IKI) spiediens.
- **Zīmola līmenis:** mans pret konkurentiem: indeksi, akciju ritms, sortimenta izmaiņas.
- **Preces līmenis:** cenas izmaiņas, akcija, OOS, LV/LT atšķirība, 30 dienu zemākā cena.
- Katram insight: tips, nopietnība (High/Medium/Info), tirgotājs, kategorija, zīmols/SKU, teksts, ieteicamā rīcība.

## 3. Datu sagatavošana pirms modeļa (2. solis)

1. Vienota "silver" tabula visiem 5 avotiem: chain, country, week, product_id, name, brand_norm, manufacturer, category L1–L3, shelf_price, promo_price, promo_flag, promo_type, discount_pct, unit_price, unit, in_stock, url.
2. **Rimi_LT dublikātu** noņemšana: kopš 2026. g. 31. nedēļas tas pats `ProductID` ir zem 2 URL.
3. **Zīmolu normalizācija:** PERGALE/PERGALĖ, KITKAT/KIT KAT, IKI zīmols jāizvelk no nosaukuma (`name_lt`, lielajiem burtiem).
4. **Kategoriju vārdnīca:** Rimi URL ceļš, Barbora `CategoryNameFullPath`, IKI `categoryId` → kopējā kategoriju hierarhija (LV/LT/EN).
5. IKI promo noteikšana pēc `loyaltyPrice < actualPrice` / `promo_id`, jo `isPromo` vienmēr ir 0.
6. Rimi `PricePerUnit` parsēšana (komats, rindu pārnesumi).
7. Datu kvalitātes uzraudzība: Rimi LV šokolādei 2026-10-16 un 10-23 nedēļā `BrandName` ir tukšs (rindas ir, zīmola nav) → vajag pārbaudi "zīmola aizpildījums < X %" un trūkstošus datus rādīt kā "n/a", nevis 0.

## 4. Ierobežojumi, par kuriem atklāti runāt pārdošanā
- Tikai e-veikalu cenas, nevis fizisko veikalu plaukts.
- Nav pozīcijas lapā (`ProductPositionInList` ir tukšs) un nav pārdošanas apjomu.
- Monitorētās kategorijas ir ierobežotas (LV plašāk, LT galvenokārt saldumi un uzkodas). Paplašināšana pēc klienta pieprasījuma ir papildu serviss.
