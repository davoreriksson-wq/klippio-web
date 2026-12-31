# Klippio

**Klippio** är en webbapp och PWA för att organisera, logga och filtrera filmklipp per projekt — med automatisk import av teknisk metadata från MediaInfo (JSON), stöd för anteckningar, datum, medverkande personer, molnsynk mellan enheter och ren PDF-export i liggande A4.

---

## Funktioner

- **Projektmappar & grundinfo** — Skapa och hantera projekt med redigerbar (och ihopfällbar) projektinformation, roller/team (t.ex. fotograf, ljud, regissör) samt generella tekniska inställningar för kamera, optik, bildprofil och ljud.
- **Import från MediaInfo (JSON) & manuell loggning** — Välj eller dra-och-släpp en eller flera `.json`-filer från MediaInfo för att automatiskt läsa ut *General*, *Video* och *Audio* (filnamn, längd, upplösning, FPS, codec, bithastighet, färgprofil, bitdjup, ljudkanaler, samplingsfrekvens samt inspelningsdatum). Det går även att skapa tomma loggar manuellt.
- **Detaljvy för varje filmlogg** — Redigera beskrivande titel, originalfilnamn, datum, personer som medverkar (med snabbval från tidigare loggade personer i projektet), användbarhetsbetyg (*Usable*, *Maybe / Backup*, *Not usable*, *Unrated*), favoritmarkering, egna anteckningar och all teknisk metadata.
- **Avancerad sök, filter & sortering** — Sök fritt eller avgränsa sökningen till titel/filnamn, personer, anteckningar eller tekniska specifikationer. Filtrera på betyg, favoriter, datum eller datumintervall, medverkande personer, källa samt upplösning, FPS, video-codec, färgprofil och ljudkanaler. Sortera på datum, senast tillagd, titel, filnamn, betyg eller längd.
- **Anpassningsbar arbetsyta** — Växla mellan kompakt listvy (*List*) och kortvy (*Detailed*) både för projekt och klipp, och minimera sektionerna för projektinfo, lägg till klipp samt sök/filter/sortering.
- **PDF-export i liggande A4** — Exportera antingen ett enskilt klipp eller valda/filtrerade klipp på projektnivå. Välj mellan fullständig rapport (*Detailed info*) eller eget urval (*Custom selection*) med kryssrutor. Utskriftsvyn använder appens webbtypsnitt (*IBM Plex Sans*, *IBM Plex Mono* och *Comfortaa*) och har fullt stöd för svenska tecken (`å, ä, ö`).
- **Offline-först & molnsynk** — All data sparas lokalt i webbläsaren (`localStorage`) utan inloggning. Logga in med Google för realtidssynk via Firebase Firestore mellan olika enheter, med möjlighet att migrera lokalt sparade projekt till ditt konto.
- **Material You (Material Design 3) & PWA** — Mörkt standardläge och ljust läge, valbara färgpaletter, justerbar täthet samt installerbar som Progressive Web App med offline-stöd.

---

## Teknikstack

- **Frontend:** React 19, TypeScript, Vite
- **Styling:** Tailwind CSS v4 med Material Design 3-tokens (`src/index.css`)
- **Ikoner:** Lucide React
- **Autentisering & molndatabas:** Firebase Authentication (Google) & Cloud Firestore
- **PWA:** `vite-plugin-pwa`
- **Regelvalidering:** ESLint + `@firebase/eslint-plugin-security-rules`

---

## Kom igång lokalt

### Förutsättningar

- Node.js 20+ (eller nyare)
- npm (eller Bun)

### Installation

```bash
git clone <url-till-ditt-repo>
cd <repo-mapp>
npm install
```

### Starta utvecklingsservern

```bash
npm run dev
```

Appen startar på `http://localhost:3000`.

### Övriga skript

| Kommando | Beskrivning |
| --- | --- |
| `npm run dev` | Startar Vite-utvecklingsservern på port 3000 |
| `npm run build` | Bygger produktionsversionen till `dist/` |
| `npm run preview` | Förhandsvisar produktionsbygget lokalt |
| `npm run lint` | Kör TypeScript-typkontroll (`tsc --noEmit`) |
| `npx eslint firestore.rules` | Validerar Firestore-säkerhetsreglerna |

---

## Firebase-konfiguration

Appen fungerar direkt lokalt via `localStorage` utan inloggning. För molnsynk och Google-inloggning använder appen Firebase-konfigurationen i `firebase-applet-config.json` (laddas i `src/lib/firebase.ts`) tillsammans med säkerhetsreglerna i `firestore.rules`.

Om du vill koppla appen till ett eget Firebase-projekt:

1. Skapa ett Firebase-projekt och aktivera **Google Sign-In** under Authentication samt **Cloud Firestore**.
2. Uppdatera `firebase-applet-config.json` med ditt projekts webbkonfiguration (`apiKey`, `authDomain`, `projectId`, `appId`, `firestoreDatabaseId` m.fl.).
3. Distribuera `firestore.rules` till ditt Firestore-projekt så att varje användare endast kommer åt sina egna projekt (`klippio_projects`) och filmloggar (`klippio_logs`).

---

## Tips: Exportera JSON från MediaInfo

Klippio läser MediaInfos standardformat för JSON (både enskilda filer och sammanslagna exporter). Med MediaInfo CLI kan du t.ex. skapa en JSON-fil direkt från terminalen:

```bash
mediainfo --Output=JSON A004_C012.MOV > A004_C012.json
```

I MediaInfo-appen (GUI) väljer du **View → JSON** och sedan **File → Export → JSON**, och släpper filen direkt i projektet i Klippio.

---

## Projektstruktur

```text
├── public/                     # Appikoner, favicon och statiska PWA-resurser
├── src/
│   ├── components/
│   │   ├── ProjectsHome.tsx        # Startsida med projektlista/kortvy
│   │   ├── ProjectWorkspace.tsx    # Projektvy med grundinfo, import, filter och klipp
│   │   ├── FilmLogDetailView.tsx   # Detaljvy för enskild filmlogg (datum, personer, anteckningar, tech)
│   │   ├── ClipFilterBar.tsx       # Återanvändbar sök-, filter- och sorteringspanel
│   │   ├── PdfExportModal.tsx      # Dialog för PDF-export med urval och filter
│   │   ├── PrintSheet.tsx          # Liggande A4-utskriftsvy (@media print)
│   │   ├── SettingsModal.tsx       # Konto, tema (MD3), täthet och statistik
│   │   └── PWAInstallButton.tsx    # Installationsknapp för PWA
│   ├── lib/
│   │   ├── firebase.ts             # Firebase-initiering (Auth & Firestore)
│   │   ├── klippioCloudService.ts  # Realtidssynk och sanering mot Firestore
│   │   ├── storage.ts              # Lokal lagring i localStorage och normalisering
│   │   ├── mediaInfoParser.ts      # Parser för MediaInfo JSON (General, Video, Audio)
│   │   ├── logFilterSort.ts        # Filtrerings- och sorteringsmotor
│   │   └── theme.ts                # Material You-teman och visningsinställningar
│   ├── types/
│   │   └── klippio.ts              # Typdefinitioner för projekt, filmloggar och PDF-export
│   ├── App.tsx                     # Huvudkomponent, navigering och synklogik
│   └── index.css                   # Material Design 3-tokens, typsnitt och A4-utskriftsregler
├── firestore.rules             # Säkerhetsregler för Cloud Firestore
├── firebase-blueprint.json     # Datamodell och schema för Firestore
└── vite.config.ts              # Vite- och PWA-konfiguration
```

---

## License

- **Source code:** The source code of this web app is licensed under the [MIT License](./LICENSE).
- **Creative content & media:** Original creative content and media (such as videos, images, audio, and text) created by the author are licensed under [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).
- **Third-party assets:** Third-party libraries, APIs, and external assets remain subject to their respective licenses.

