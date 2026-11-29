# Tréninkový deník

Webová aplikace pro svěřenkyně: na úvodní obrazovce si vyberou svůj účet (bez hesla, zapamatuje se),
po otevření uvidí **dnešní trénink**, jedním klepnutím **kamarádku**, pohled **den / týden / měsíc**,
**časomíry se zvukem**, které si aplikace sama sestaví z textu tréninku, a **hodnocení 1–10**.
Hodnocení se hned zapíše do Google tabulky do řádku pod tréninkem (vidíš ho na Disku) a aplikace si
tabulku vzápětí stáhne znovu. Holky mají **Můj přehled** (grafy, co se povedlo, nejbližší tréninky),
trenér **Přehled obou** (dnes, týden vedle sebe, chybějící hodnocení, grafy a tabulka hodnocení s filtry).
U grafů jde vybrat hodnoty (únava, bolest, psychika, spánek), období (2 týdny – celá sezóna) a koho – když vybereš
jednu hodnotu a obě holky, uvidíš je v jednom grafu pro porovnání. Tabulka hodnocení jde filtrovat podle
sportovkyně, období a typu (vše / vysoké hodnoty / s textem / nevyplněné), dole je průměr. Světlý i tmavý vzhled.

Data se berou z tabulky **Treninkovy_denik_2026/27**. Tréninky dál píšeš v tabulce úplně stejně jako teď.

```
aplikace_treninky/
├─ www/                 ← samotná aplikace (web i obsah APK)
│  ├─ index.html, styles.css, config.js (← API_URL)
│  ├─ js/  parser.js · api.js · timer.js · icon.js · app.js · demo-data.js
│  └─ manifest.webmanifest, sw.js, icons/
├─ android/             ← Android aplikace (obal kolem www/, stejně jako u aplikace s počasím)
├─ .github/workflows/   ← android.yml (sestaví APK) + web.yml (volitelně web na GitHub Pages)
├─ github-workflows/    ← kopie těch dvou yml (kdyby se složka .github při nahrávání ztratila)
├─ apps-script/Code.gs  ← backend v Google Apps Scriptu (čte a zapisuje tabulku)
├─ tests/               ← node tests/test-parser.js · node tests/test-apps-script.js
└─ docker-compose.yml   ← lokální spuštění na http://localhost:8080
```

---

## 0. Vyzkoušet hned (demo)

Otevři `www/index.html` v prohlížeči (dvojklik) – teď už běží **naostro** s tvou tabulkou.
Kdybys chtěl demo, vymaž v `config.js` `API_URL` (pak běží **demo**
s daty z listopadu – hodnocení se v demu ukládá jen do prohlížeče).

Nebo přes Docker: `docker compose up` a otevři http://localhost:8080.

## 1. Backend v Google Apps Scriptu (jednou, ~5 minut)

> **Hotovo (29. 11. 2026):** backend je nasazený z tvého účtu jako projekt „Projekt bez názvu“ na script.google.com
> (klidně ho přejmenuj na „Tréninkový deník – API“). Adresa je už vložená v `www/config.js`:
> `https://script.google.com/macros/s/AKfycbzeis8qH1edFQg2qgm9yxuuWqbg51e9mP1pMr4W7SpxtxxYOg9io8qDqQlPnbhyZeQ/exec`
> Kroky níže jsou jen pro případ, že bys ho někdy zakládal znovu.

1. Otevři **https://script.google.com** → **Nový projekt**. Pojmenuj ho třeba „Tréninkový deník API“.
2. Smaž obsah `Kód.gs` a vlož celý `apps-script/Code.gs`.
3. Nahoře v souboru zkontroluj **UZIVATELE** – Linda, Kiki a Trenér. Tyhle účty se ukážou na úvodní
   obrazovce aplikace. Hesla nejsou – kdo má odkaz na aplikaci, vybere si účet. (Kdyby ses někdy chtěl
   pojistit, dá se doplnit PIN.)
4. Ulož (Ctrl+S). V horní liště vyber funkci **`nastaveni`** a klikni **▶ Spustit**.
   Google se zeptá na oprávnění → vyber svůj účet → *Rozšířená nastavení* → *Přejít na … (nebezpečné)* → *Povolit*.
   (Je to tvůj vlastní skript, proto ta hláška.) V protokolu uvidíš nalezené listy a jména Linda, Kiki.
   Funkce zároveň vytvoří list **„Hodnocení z aplikace“**, kam se každé hodnocení zapíše i jako čísla.
5. **Nasadit → Nové nasazení** → ozubené kolečko → **Webová aplikace**
   - *Spustit jako:* **Já**
   - *Kdo má přístup:* **Kdokoli**
   → **Nasadit** → zkopíruj **URL webové aplikace** (končí `/exec`).
6. Do `www/config.js` vlož tu adresu: `API_URL: 'https://script.google.com/macros/s/…/exec',`

> Když později změníš cokoli v `Code.gs` (např. přidáš svěřenkyni): **Nasadit → Spravovat nasazení → ✏️ → Verze: Nová verze → Nasadit**.
> Adresa zůstane stejná. Funkce `odhlasitVsechny` odhlásí všechna zařízení najednou.

## 2. Do telefonu (APK přes GitHub) – stejně jako aplikace s počasím

1. **Ostrá data:** do `www/config.js` vlož adresu z kroku 1 (`API_URL: 'https://script.google.com/macros/s/…/exec'`).
   Bez ní bude APK v **demo režimu** (ukázková data z listopadu) – i to jde na vyzkoušení.
2. Na GitHubu vytvoř nový repozitář, např. `treninky`. Doporučuju **soukromý** (Private) – v `config.js`
   je adresa tvého Apps Scriptu a kdo ji zná, může si vybrat účet a číst tréninky.
3. *Add file → Upload files* → přetáhni **obsah** složky `aplikace_treninky` (`www`, `android`, `apps-script`,
   `tests`, `README.md`…) → *Commit*.
4. Workflow: zkontroluj, že v repozitáři je `.github/workflows/android.yml`. Pokud ne (Windows/GitHub skryté
   složky s tečkou často vynechá): *Add file → Create new file*, jako název napiš `.github/workflows/android.yml`
   a vlož obsah souboru `github-workflows/android.yml` → *Commit*.
5. *Actions → android → Run workflow*. Za ~3–4 minuty je APK v *Releases → „Tréninkový deník APK (poslední)“*
   (`treninkovy-denik.apk`), případně v *Artifacts* daného běhu.
6. Stáhni APK v telefonu (přihlášený na GitHubu) a nainstaluj (povol instalaci z neznámých zdrojů).
   Holkám ho pošli třeba přes WhatsApp / Messenger.

**Aktualizace:** změníš soubory ve `www/` nebo `android/`, nahraješ na GitHub → APK se sestaví samo
(workflow se spouští i při nahrání změn). Nové APK jde nainstalovat přes staré (stejný podpis, data zůstanou).
Při větších verzích zvyš v `android/app/build.gradle` `versionCode` o 1.

**Co umí Android verze navíc oproti webu:** displej se během časomíry nevypne, vibrace při změně fáze,
hlasové pokyny česky přes hlas telefonu, tlačítko Zpět nejdřív zavře otevřené okno, světlý/tmavý vzhled
podle telefonu (v aplikaci jde přepnout ručně), spojení s Google tabulkou jde přímo z telefonu.

**(Volitelně) web zdarma:** v repozitáři je i `web.yml` – *Settings → Pages → Source: GitHub Actions* a web
poběží na `https://<účet>.github.io/<repozitář>/` (u soukromého repozitáře jen s placeným GitHubem).

## 3. Jak to funguje s tabulkou

- Listy **Září … Srpen**, řádek 1 = hlavička. Sportovkyně se poznají podle sloupců **„Trénink Jméno“**
  → nová svěřenkyně = nový sloupec „Trénink Jméno“ + nový účet v `UZIVATELE`.
- Řádek s datem = trénink, **řádek pod ním = hodnocení**. Aplikace do této buňky zapíše vaši šablonu
  „Na zkopírování“ a jen do ní doplní čísla:
  `unava po treninku 3, sval. bolest/ztuhlost 2, psychika 4, spanek 3`
  a na další řádek `Pozitivní věc: …` / `Poznámka: …`, jen když je holka vyplní.
  Šablonu změníš v `Code.gs` → `SABLONA_HODNOCENI` (čísla jdou místo `{unava}`, `{bolest}`, `{psychika}`, `{spanek}`).
- Zápis je okamžitý: holka klepne „Uložit do tabulky“ a za 1–2 s je hodnocení v tabulce na Disku.
  Bez signálu se uloží v telefonu a odešle se samo, jakmile je online.
  Když řádek pro hodnocení chybí, aplikace ho vloží.
- „Volno“, „Volno/fotbal“, „Volno?“ = den volna. Prázdné nebo „Zatím nic“ = ještě nezapsáno.
- **Odrážky:** řádek začínající `-`, `–`, `•`, `*`, `+ ` nebo `1.` / `1)` se v aplikaci ukáže jako odrážka
  (a odrážky s časem aplikace použije i do časomíry kruháče / posilovny).
  Pozor: když buňka v Google tabulce **začíná** pomlčkou nebo `+`, Google ji vezme jako vzorec a ukáže `#ERROR!`.
  Stačí na začátek napsat apostrof `'` nebo dát odrážky až od druhého řádku (jako teď). Aplikace na to upozorní.
- Na **volno** (a dny bez zapsaného tréninku) se hodnocení nenabízí.
- Do hodnocení jde nepovinně připsat i **Časy / výkony** (zapíše se jako řádek `Časy: …`).
- Text v dalších sloupcích (E, F…) se ukáže jako **Poznámka** k danému dni.
- Svěřenkyně vidí trénink kamarádky, ale **ne její hodnocení** (změníš v `Code.gs`: `UKAZOVAT_HODNOCENI_KAMARADKY`).
- Po uložení hodnocení aplikace ukáže, kam přesně se zapsalo (např. *Listopad, buňka C55*), a hned si tabulku stáhne znovu.
- Chybějící hodnocení se ukazují jen jako upozornění s daty (bez počítání). Tlačítkem
  **Ignorovat tréninky starší než týden** se starší skryjí (pamatuje si to; jde to vrátit).

## 4. Časomíry

Aplikace si **přečte celý trénink a sama z něj sestaví všechny časomíry**, které v něm jsou – u každé je ▶ pro spuštění
a ✎ pro úpravu. Když jich je víc, jde spustit i **Celý trénink za sebou**.

| V tréninku napíšeš | Aplikace udělá |
|---|---|
| `8x(3xcca80m) … pauzy jsou 1min mezi během v sérii/3min mezi sériema` | 8 sérií × 3 úseky, pauza 1 min, mezi sériemi 3 min |
| `5x(150+150)`, `6x(200+100+200)`, `5x(100 - [18,5-19,5s]; 200 …)` | série s úseky, u úseků cílový čas |
| `6x(3xpo dvou schodech)` + `4x(3xpo jednom schodu)` | jedna časomíra se dvěma bloky |
| `5x300m na 80% (52s-53s)` · `4min pauza` | 5 úseků, pauza 4 min, cíl 52–53 s |
| `kruháček(3série):` + cviky (`- Mountain climbers 20s`, `- kliky 8x`) · `mezi cvikama 30-45s` · `mezi seriema 3min` | kruh: cviky s časem běží samy, cviky na počet = Hotovo |
| `4xkontrast saně … saně 20m, poté sprint 30m` + pauzy | saně → pauza → sprint, ×4 |
| posilovna: `bench 3x6 40kg`, `Copenhagen plank 3x30s`, `4x(4x(5tlak + 5volno))` | jedna časomíra „Posilovna“: série, výdrže, izometrie a pauzy mezi sériemi |
| `pauzy klasika` | 1 min mezi úseky, 3 min mezi sériemi |

Pauzy se berou z řádku se sérií, pak z textu pod ní, pak nad ní. Úsek bez času (běh, série v posilovně) je **ruční**:
holka klepne **Hotovo** a pauza se rozjede sama. 3 s před koncem pípá, na konci jiný tón + vibrace, obrazovka nezhasne,
volitelně hlasové pokyny česky. Pod tím jsou ještě „Jednotlivé časy“ pro rychlý odpočet jedné pauzy.

## 4b. Aktualizace dat

> **Ukázka (demo) živá data nestahuje** – má v sobě kopii tabulky. Živě se tabulka čte až po napojení
> na Apps Script (krok 1 a `API_URL` v `config.js`). Potom se každá změna v tabulce v aplikaci objeví
> při otevření, při stažení prstem dolů, tlačítkem ⟳ nebo samo každé 2 hodiny.


Aplikace stahuje tabulku **při každém otevření**, při návratu do aplikace (když jsou data starší 15 min)
a **každé 2 hodiny**, když je otevřená. Na telefonu stačí stáhnout stránku prstem dolů. Kdy naposledy, je vidět nahoře („aktualizováno 12:34“), tlačítkem ⟳ jde obnovit hned.
Intervaly se mění v `www/config.js` (`REFRESH_MINUTES`, `RESUME_REFRESH_MINUTES`).

## Testy

```
node tests/test-parser.js       # čtení tabulky, hodnocení, časy
node tests/test-apps-script.js  # backend s napodobenou tabulkou (přihlášení, skrývání, zápis)
```
