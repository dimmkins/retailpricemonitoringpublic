# Projekta konteksts (CLAUDE.md)

> Noklusētā veidne visiem ELVA Microsoft Fabric / Power BI projektiem.
> Aizpildi sadaļu **„Projekta specifika”**, pārējais paliek nemainīgs.

## 1. Vide

- **Platforma:** Microsoft Fabric + Power BI (workspaces, Lakehouse, Warehouse, semantiskie modeļi, atskaites).
- **Projekta formāts:** Power BI atskaites un modeļi tiek glabāti kā **PBIP** (PBIR + TMDL), versiju kontrolē Git.
- **Savienošanās:** tikai caur **Azure CLI** (`az`) un, ja pieejams, **Fabric CLI** (`fab`). Nekādu pieslēgšanās datu kodā vai konfigurācijā.
- **papildus informācija**

### Autentifikācija

```bash
# Interaktīva pieslēgšanās (lietotāja konts)
az login --tenant <TENANT_ID>
az account show                     # pārbaude, vai pareizais tenants/abonements

# Tokens Fabric / Power BI REST API (netiek saglabāts failos)
az account get-access-token --resource https://api.fabric.microsoft.com
az account get-access-token --resource https://analysis.windows.net/powerbi/api

# REST izsaukumi
az rest --method get --resource https://api.fabric.microsoft.com \
        --url https://api.fabric.microsoft.com/v1/workspaces
```

### Drošības noteikumi (GDPR / ISO 27001 / NIS2)

- **Nekad** nerakstīt čatā, kodā vai šajā failā paroles, client secrets, tokenus, connection strings ar piekļuves datiem.
- Service principal noslēpumi — tikai **Azure Key Vault**; CI/CD — managed identity vai federated credentials.
- Mazāko privilēģiju princips: Workspace lomas (Viewer / Contributor / Member / Admin) piešķirt tikai pēc vajadzības.
- Personas datus (vārdi, e-pasti, personas kodi) atskaišu paraugos un vaicājumu rezultātos — anonimizēt vai pseidonimizēt.
- Ražošanas (prod) workspace izmaiņas tikai caur deployment pipeline vai Git, ne manuāli.

## 2. Projekta specifika (aizpildīt)

| Lauks | Vērtība |
|---|---|
| Klients / projekts | `<nosaukums>` |
| Tenant | `<tenant nosaukums, ne ID, ja nav nepieciešams>` |
| Workspaces (dev / test / prod) | `<WS-Dev>`, `<WS-Test>`, `<WS-Prod>` |
| Capacity / SKU | `<F64 …>` |
| Galvenie Fabric item | `<Lakehouse, Warehouse, notebooks, pipelines>` |
| Semantiskie modeļi | `<modelis — režīms: Import / DirectQuery / Direct Lake>` |
| Atskaites | `<atskaites nosaukums — auditorija>` |
| Git repozitorijs / zars | `<Azure DevOps / GitHub, main / dev>` |
| Atbildīgais | `<loma, ne personas dati>` |

## 3. Pieejamie plugin un skill — kad ko lietot

### Plugin `reports` — Power BI atskaites (PBIR)

| Skill | Kad lietot |
|---|---|
| `reports:create-pbi-report` | Jauna atskaite no nulles: lapas, vizuāļi, KPI, filtri, publicēšana |
| `reports:pbir-cli` | Jebkurš darbs ar esošu `.pbip`/`.pbir`: vizuāļu maiņa, validācija, ekrānuzņēmumi no Power BI Desktop |
| `reports:pbi-report-design` | Dizaina lēmumi: izkārtojums, krāsas, diagrammu izvēle, pieejamība |
| `reports:modifying-theme-json` | Tēmas izveide, korporatīvais stils, lokālo formatējumu tīrīšana |
| `reports:review-report` | Atskaites audits: kvalitāte, lietojums, neizmantotas atskaites |

Aģenti pārbaudei: `reports:deneb-reviewer`, `reports:python-reviewer`, `reports:r-reviewer`, `reports:svg-reviewer` — pirms pielāgota vizuāļa nodošanas.

### Plugin `pbip` — projekta struktūra

| Skill | Kad lietot |
|---|---|
| `pbip:pbip` | PBIP struktūra, thick/thin atskaites, projekta pārdēvēšana, fork |
| `pbip:pbir-format` | Jautājumi par `visual.json`, PBIR JSON shēmām, nosacīto formatēšanu |
| `pbip:tmdl` | Tieša `.tmdl` failu rediģēšana, BIM → TMDL konvertācija |

Aģents `pbip:pbip-validator` — pirms commit vai ja PBIP neatveras.

### Plugin `semantic-models` — semantiskie modeļi

| Skill | Kad lietot |
|---|---|
| `semantic-models:semantic-model` | Modeļa dizains, mēri, relācijas, RLS, calculation groups, incremental refresh |
| `semantic-models:dax` | Lēni mēri, DAX optimizācija un atkļūdošana |
| `semantic-models:power-query` | M kods, query folding, partīciju izteiksmes |
| `semantic-models:organize-semantic-model` | Modeļa sakārtošana: nosaukumi, display folders, apraksti, gatavība Copilot |
| `semantic-models:refresh-semantic-model` | Refresh palaišana, grafiks, kļūdu analīze |
| `semantic-models:lineage-analysis` | Ietekmes analīze: kuras atskaites atkarīgas no modeļa |

Aģents `semantic-models:semantic-model-auditor` — best practice audits pirms nodošanas klientam.

### Plugin `fabric-skills` — Microsoft Fabric

| Joma | Skill |
|---|---|
| Lakehouse / Spark / notebooks / MLV | `spark-cli` |
| Warehouse, SQL endpoint, Mirrored DB | `sqldw-cli` |
| Fabric SQL database (OLTP) | `sqldb-cli` |
| Dataflow Gen2 | `dataflows-cli` |
| Real-Time: Eventhouse / Eventstream / Activator | `eventhouse-cli`, `eventstream-cli`, `activator-cli` |
| Arhitektūra (Bronze/Silver/Gold) | `e2e-medallion-architecture` |
| Semantiskais modelis Fabric pusē (deploy, savienojumi) | `semantic-model-authoring` |
| Biznesa jautājumi par datiem atskaitēs | `fabriciq` |
| ALM: Git sinhronizācija / deployment pipelines | `git-integration-operations-cli`, `deployment-pipelines-authoring-cli` |
| Mainīgie starp vidēm | `variable-library-cli` |
| Item meklēšana visos workspaces | `search-consumption-cli` |
| Pārvaldība: katalogs, politikas | `onelake-catalog-cli`, `fabric-policies-cli` |
| Migrācija (Synapse / Databricks / HDInsight / ADF) | `synapse-migration`, `databricks-migration`, `hdinsight-migration`, `pipeline-migration` |
| Capacity izmaksu novērtējums | `e2e-fabric-cost-estimation` |

Aģenti plašākiem uzdevumiem: `FabricDataEngineer` (vairāku workload darbplūsmas), `FabricAdmin` (capacity, piekļuves, governance), `FabricAppDev` (lietotnes virs Fabric), `FabricIQ` (datu jautājumi Power BI).

## 4. Tipiska darbplūsma

1. **Sākums:** `az login` → `az account show` → `search-consumption-cli` (atrast workspace un item ID).
2. **Dati:** `e2e-medallion-architecture` (plāns) → `spark-cli` / `sqldw-cli` / `dataflows-cli` (izpilde).
3. **Modelis:** `semantic-models:semantic-model` → `dax` / `power-query` → `organize-semantic-model` → `semantic-model-auditor`.
4. **Atskaite:** `create-pbi-report` vai `pbir-cli` → `pbi-report-design` + `modifying-theme-json` → `pbip-validator`.
5. **Piegāde:** `git-integration-operations-cli` → `deployment-pipelines-authoring-cli` (dev → test → prod) → `refresh-semantic-model`.
6. **Uzturēšana:** `review-report`, `lineage-analysis` pirms izmaiņām, `FabricAdmin` capacity uzraudzībai.

## 5. Konvencijas

- Izmaiņas modelī un atskaitē — vienā zarā, commit ziņojumā norādīt ietekmētos objektus.
- Pirms prod izmaiņām — `lineage-analysis` ietekmes pārbaude.
- Atbilstības jautājumos galīgo vērtējumu sniedz ELVA valde.
