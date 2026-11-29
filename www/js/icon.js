/* Ikona aplikace: deníček (kroužková vazba, gumička, záložka) s běžcem – bez podkladové dlaždice. */
(function (root) {
  var svg =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<defs>' +
    '<linearGradient id="tdCover" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4f3a"/><stop offset=".55" stop-color="#ff8a3d"/><stop offset="1" stop-color="#ffc23c"/></linearGradient>' +
    '</defs>' +
    '<g transform="rotate(-8 32 32)">' +
    // záložka vykukující dole
    '<path d="M38 52v10l3-2.4 3 2.4V52z" fill="#12b39a"/>' +
    // stín + stránky
    '<rect x="15" y="8.5" width="40" height="50" rx="8" fill="#5a1d0c" opacity=".15"/>' +
    '<rect x="14" y="5.5" width="40" height="50" rx="8" fill="#fffaf3" stroke="#eadccb" stroke-width="1"/>' +
    '<path d="M52.2 12v37M50.2 11v39" stroke="#e6d6c3" stroke-width=".9"/>' +
    // desky
    '<rect x="10.5" y="4" width="39" height="50" rx="8" fill="url(#tdCover)"/>' +
    // jemná linka hřbetu (rovná, žádný ovál)
    '<path d="M16.5 6v46" stroke="#fff" stroke-opacity=".22" stroke-width="1.4"/>' +
    // gumička
    '<rect x="42.4" y="4" width="3.4" height="50" fill="#4b3c8f"/>' +
    // kroužková vazba
    '<path d="M7 11.5h7.5M7 19.5h7.5M7 27.5h7.5M7 35.5h7.5M7 43.5h7.5" fill="none" stroke="#4b3c8f" stroke-width="2.6" stroke-linecap="round"/>' +
    // běžec
    '<g fill="none" stroke="#fff" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M30 21.5l-3.6 11"/>' +
    '<path d="M29.1 24.2l5.2 2.6 2.9-3.8"/>' +
    '<path d="M29.1 24.2l-4.8 2.4-2.2 3.9"/>' +
    '<path d="M26.4 32.5l5.6 3.3-.2 7"/>' +
    '<path d="M26.4 32.5l-3 6.3-5.6 1.4"/>' +
    '</g>' +
    '<circle cx="31.9" cy="16.2" r="3.6" fill="#fff"/>' +
    // čáry pohybu
    '<path d="M19.5 22.5h3.5M18.5 27.5h4.5M20 32.5h3" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".75"/>' +
    // jiskra
    '<path d="M38.6 9.2l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9z" fill="#fff"/>' +
    '</g></svg>';
  root.TD = root.TD || {};
  root.TD.ICON_SVG = svg;
  if (typeof module !== 'undefined' && module.exports) module.exports = svg;
})(typeof window !== 'undefined' ? window : globalThis);
