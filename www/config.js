/*
 * Nastavení aplikace
 * ------------------
 * API_URL: adresa nasazeného Google Apps Scriptu (končí na /exec).
 *          Návod je v README.md, krok 2.
 *          Když je prázdné, aplikace běží v DEMO režimu s ukázkovými daty
 *          (na úvodní obrazovce se vybere Linda, Kiki nebo Trenér).
 */
window.TD = window.TD || {};
window.TD.CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbzeis8qH1edFQg2qgm9yxuuWqbg51e9mP1pMr4W7SpxtxxYOg9io8qDqQlPnbhyZeQ/exec',

  APP_NAME: 'Tréninkový deník',

  // Šablona hodnocení pro demo (v ostrém provozu ji posílá Code.gs – SABLONA_HODNOCENI).
  EVAL_TEMPLATE: 'unava po treninku {unava}, sval. bolest/ztuhlost {bolest}, psychika {psychika}, spanek {spanek}',

  // Nápověda ke stupnici u hodnocení (zobrazí se ve formuláři). Klidně uprav.
  SCALE_HINT: 'Stupnice 1–10, vyplň tak, jak jste zvyklé v tabulce.',
  // Od jaké hodnoty se v přehledu trenéra hodnota zvýrazní.
  HIGH_ALERT: 7,
  // Jak často se data z tabulky obnoví samy, když je aplikace otevřená (minuty).
  // Při spuštění aplikace se data stahují vždy.
  REFRESH_MINUTES: 120,
  // Když se holka do aplikace vrátí (byla na pozadí) a data jsou starší než tohle, obnoví se.
  RESUME_REFRESH_MINUTES: 15,

  // Kolik dní zpětně hlídat chybějící hodnocení (tlačítkem jdou skrýt tréninky starší než týden).
  MISSING_DAYS: 30,

  // Demo: mají se svěřenkyně navzájem vidět hodnocení? (na serveru se nastavuje v Code.gs)
  DEMO_SHOW_FRIEND_EVALUATIONS: false
};
