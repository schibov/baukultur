(() => {
  // ---------- Kategorien, Icons, Farben
  const ICON = {
    sakral: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v18M7.5 8h9"/></svg>',
    oeffentlich: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 4l9 6.5"/><path d="M4.5 10.5V20M8 10.5V20M12 10.5V20M16 10.5V20M19.5 10.5V20M3 20.5h18"/></svg>',
    wohnbau: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V10"/><path d="M9.5 20.5v-6h5v6"/></svg>',
    landwirtschaft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20.5V10l9-6 9 6v10.5z"/><path d="M8 20.5v-7h8v7M8 13.5l8 7M16 13.5l-8 7"/></svg>',
    gewerbe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V11l4.5 2.7V11l4.5 2.7V11l4.5 2.7V21M3 21h18"/></svg>',
    andere: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="6"/></svg>',
    schiff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 15h18l-2.5 4.5h-13z"/><path d="M6 15v-4h12v4"/><path d="M10 11V7h3v4"/></svg>'
  };
  const KINDS = Object.keys(ICON);
  const kind = k => /Schiff/.test(k) ? 'schiff' : /Kirchlich/.test(k) ? 'sakral' : /Wohn/.test(k) ? 'wohnbau' : /Landwirt/.test(k) ? 'landwirtschaft'
    : /Gewerbe|Industrie/.test(k) ? 'gewerbe' : /Öffentlich|Dienstleistung|Wehr|Verkehr/.test(k) ? 'oeffentlich' : 'andere';
  const BEW = { 3: 'schützenswert', 2: 'erhaltenswert', 1: 'dokumentiert', 0: 'nicht bewertet' };
  const BEW_COL = { 3: '#0B1E5B', 2: '#2F6BEB', 1: '#A3A29C', 0: '#A3A29C' };
  const BAND_COL = ['#0B1E5B', '#1D3FAF', '#2F6BEB', '#5C90F2', '#A6C1F7']; // helle Töne kräftiger (28.12.)
  const UNK = '#C9C7BF';
  const BAND_TXT = ['vor 1500', '1500–1799', '1800–1914', '1915–1945', 'ab 1946'];
  const LIGHT = new Set(['#5C90F2', '#A6C1F7', UNK, '#A3A29C']);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const titleOf = p => p.name || p.gbez || p.adr || p.typ || 'Objekt ohne Namen';
  const yearTxt = p => p.bj ? String(p.bj) : (p.bp ? p.bp.replace('Vor', 'vor').replace('-', '–') : '');
  const band = p => {
    if (p.bj) return p.bj < 1500 ? 0 : p.bj < 1800 ? 1 : p.bj < 1915 ? 2 : p.bj < 1946 ? 3 : 4;
    if (p.bp === '1919-1945') return 3;
    if (/^(19[4-9]|20)/.test(p.bp || '')) return 4;
    return -1;
  };

  // ---------- Zustand
  const app = document.getElementById('app');
  let mode = 'bj', year = null, histOn = false, fBew = 'alle', fKdv = '0';
  let ALL = [], DOC = [], BAGR = {}, GRP = [], grpById = {};
  const byId = {};

  // Zeit: Gibt es das Gebäude im gewählten Jahr? 2 = sicher, 1 = unsicher (Baujahr unbekannt/ungenau), 0 = noch nicht gebaut
  const existed = p => {
    if (year === null) return 2;
    if (p.bj) return p.bj <= year ? 2 : 0;
    const m = /^(\d{4})-(\d{4})$/.exec(p.bp || '');
    if (m) return year >= +m[2] ? 2 : year >= +m[1] ? 1 : 0;
    if (/^vor 1919$/i.test(p.bp || '')) return year >= 1919 ? 2 : 1;
    return 1;
  };
  let theme = null; // aktives Thema (Test 28.12.)
  const passes = p => (fBew === 'alle' || String(p.bew) === fBew) && (fKdv === '0' || p.kdv === 1) && (!theme || theme.match(p));
  const colOf = p => mode === 'bew' ? (BEW_COL[p.bew] || BEW_COL[1]) : (BAND_COL[p.band] || UNK);

  // ---------- Historische Karten (swisstopo Zeitreise). Optional, per Knopf.
  const WMTS = (layer, time) => `https://wmts.geo.admin.ch/1.0.0/${layer}/default/${time}/3857/{z}/{x}/{y}.png`;
  const histFor = y => {
    if (y === null) return null;
    if (y >= 1965) return { url: WMTS('ch.swisstopo.pixelkarte-farbe-pk25.noscale', 1970), label: 'Landeskarte', yr: '1970' };
    if (y >= 1952) return { url: WMTS('ch.swisstopo.pixelkarte-farbe-pk25.noscale', 1960), label: 'Landeskarte', yr: '1960' };
    if (y >= 1900) return { url: WMTS('ch.swisstopo.hiks-siegfried', 1930), label: 'Siegfriedkarte', yr: '1930' };
    if (y >= 1870) return { url: WMTS('ch.swisstopo.hiks-siegfried', 1880), label: 'Siegfriedkarte', yr: '1880' };
    if (y >= 1845) return { url: WMTS('ch.swisstopo.hiks-dufour', 'current'), label: 'Dufourkarte', yr: 'um 1864' };
    return false;
  };

  // ---------- Titelseite
  const TILES = [['pano', 'span 3'], ['kapelle'], ['palast', 'span 2'], ['css', 'span 2'], ['weggis'], ['suva'], ['geissenstein', 'span 2']];
  document.getElementById('mosaic').innerHTML = TILES.map(([n, s], i) =>
    `<div class="tile" style="--i:${i};${s ? 'grid-column:' + s : ''}"><i style="background-image:url(img/${n}.jpg)"></i></div>`).join('');
  document.getElementById('startBtn').onclick = () => { app.classList.add('started'); map.resize(); autoStart();
    try { if (!localStorage.getItem('seenSearch')) { localStorage.setItem('seenSearch', '1'); setTimeout(() => setSearch(true, false), 700); } } catch (e) {} };

  // ---------- Karte
  // Ersatz, falls das Gerät keine Karte darstellen kann (kein WebGL): Suche, Liste und Details laufen trotzdem.
  function stubMap(center, zoom) {
    const h = {}, once = {};
    const fire = t => { (h[t] || []).forEach(f => f({})); (once[t] || []).splice(0).forEach(f => f({})); };
    let c = { lng: center[0], lat: center[1] }, z = zoom;
    const src = () => ({ setData() {}, getClusterExpansionZoom: () => Promise.resolve(z + 2) });
    return {
      stub: true,
      on(t, a, b) { if (typeof a === 'function') (h[t] = h[t] || []).push(a); if (t === 'load') setTimeout(() => a({}), 0); },
      once(t, f) { (once[t] = once[t] || []).push(f); },
      addControl() {}, resize() {}, addImage() {}, hasImage: () => true,
      addSource() {}, addLayer() {}, removeLayer() {}, removeSource() {}, getLayer: () => null,
      getSource: () => src(), getCanvas: () => ({ style: {} }),
      getZoom: () => z, getCenter: () => c,
      getBounds: () => ({ contains: ([lo, la]) => Math.abs(lo - c.lng) < 0.006 && Math.abs(la - c.lat) < 0.004 }),
      flyTo(o) { c = { lng: o.center[0], lat: o.center[1] }; z = o.zoom || z; setTimeout(() => fire('moveend'), 0); },
      easeTo(o) { this.flyTo(o); }
    };
  }
  let map;
  try {
    map = new maplibregl.Map({
      container: 'map',
      style: 'https://vectortiles.geo.admin.ch/styles/ch.swisstopo.basemap.vt/style.json',
      center: [8.3093, 47.0502], zoom: 14.2, maxZoom: 19, minZoom: 10, attributionControl: false,
      dragRotate: false, pitchWithRotate: false, touchPitch: false
    });
    map.touchZoomRotate.disableRotation(); // Norden immer oben (wie Google Maps)
  } catch (e) {
    map = stubMap([8.3093, 47.0502], 15.5);
    document.getElementById('map').innerHTML = '<div class="nomap">Die Karte kann auf diesem Gerät nicht angezeigt werden. Suche und Gebäude-Infos funktionieren trotzdem.</div>';
  }
  // Quellen stehen im «?»-Menü; auf der Karte bleibt nur der kurze Vermerk «© swisstopo» neben dem «?»

  // Pins wie im Mockup: Tropfen mit Kategorie-Icon, auf Canvas gezeichnet (keine Schriftdateien nötig)
  const iconImg = {};
  const loadIcons = () => Promise.all(KINDS.flatMap(k => ['#ffffff', '#111111'].map(c => new Promise(res => {
    const im = new Image();
    im.onload = () => { iconImg[k + c] = im; res(); }; im.onerror = res;
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ICON[k].replace(/currentColor/g, c).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" '));
  }))));
  const PR = 2;
  function pinImage(col, k) {
    const W = 36, H = 44, c = document.createElement('canvas'); c.width = W * PR; c.height = H * PR;
    const g = c.getContext('2d'); g.scale(PR, PR);
    const cx = W / 2, cy = 17, r = 14.5;
    const drop = () => { g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.80, Math.PI * 0.20); g.lineTo(cx, H - 2); g.closePath(); };
    g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 3; g.shadowOffsetY = 1;
    drop(); g.fillStyle = '#fff'; g.fill(); g.shadowColor = 'transparent';
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(22,41,46,.55)'; g.stroke();
    g.beginPath(); g.arc(cx, cy, r - 3.5, 0, Math.PI * 2); g.fillStyle = col; g.fill();
    const im = iconImg[k + (LIGHT.has(col) ? '#111111' : '#ffffff')];
    if (im) g.drawImage(im, cx - 7.5, cy - 7.5, 15, 15);
    return { width: c.width, height: c.height, data: g.getImageData(0, 0, c.width, c.height).data };
  }
  function clusterImage(n) {
    const txt = n > 999 ? Math.round(n / 100) / 10 + 'k' : String(n);
    const d = n < 20 ? 30 : n < 100 ? 36 : 42, c = document.createElement('canvas'); c.width = c.height = d * PR;
    const g = c.getContext('2d'); g.scale(PR, PR);
    g.beginPath(); g.arc(d / 2, d / 2, d / 2 - 1.5, 0, Math.PI * 2); g.fillStyle = '#26324D'; g.fill(); // Sammelblasen: dunkles Schieferblau statt Schwarz
    g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = '#fff'; g.font = '700 13px Inter, -apple-system, Helvetica, Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, d / 2, d / 2 + 0.5);
    return { width: c.width, height: c.height, data: g.getImageData(0, 0, c.width, c.height).data };
  }
  map.on('styleimagemissing', e => {
    const id = e.id;
    if (id.startsWith('cl-')) map.addImage(id, clusterImage(+id.slice(3)), { pixelRatio: PR });
    else if (id.startsWith('pin|')) { const [, col, k] = id.split('|'); map.addImage(id, pinImage(col, k), { pixelRatio: PR }); }
  });

  let mapReady = false, dataReady = false, started = false;
  const tryStart = () => { if (mapReady && dataReady && !started) { started = true; setup(); deepLink(); } };
  // Geteilter Link (#o=ID oder #g=ID): Titelseite überspringen und Objekt öffnen
  function deepLink() {
    const m = /^#([og])=([0-9A-Fa-f-]{36}|KGS-\d+)$/.exec(location.hash); if (!m) return;
    const id = m[2].toUpperCase(); app.classList.add('started'); map.resize();
    if (m[1] === 'o') { const f = byId[id] || byId[id.toLowerCase()]; if (!f) return; const p = f.properties; map.jumpTo({ center: [p.lon, p.lat], zoom: 17 }); open(p.id); }
    else { const f = grpById[id] || grpById[id.toLowerCase()]; if (!f) return; map.jumpTo({ center: [f.properties.lon, f.properties.lat], zoom: 16 }); openGroup(f.properties.id); }
  }
  map.on('load', () => { mapReady = true; tryStart(); document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'); });
  Promise.all([fetch('data/objekte.geojson').then(r => r.json()), fetch('data/baugruppen.geojson').then(r => r.json()), loadIcons()])
    .then(([obj, bg]) => {
      ALL = obj.features.filter(f => f.properties.bew >= 2 || f.properties.kdv);
      DOC = obj.features.filter(f => f.properties.bew === 1 && !f.properties.kdv); // «Dokumentation»: nicht im Kartendienst des Kantons, daher kein Infotext → nicht gezeigt
      DOC.filter(f => WP_EXTRA[f.properties.id]).forEach(f => { Object.assign(f.properties, WP_EXTRA[f.properties.id]); ALL.push(f); }); // «Dokumentation» mit Wikipedia-Artikel
      SHIPS.forEach((sh, i) => ALL.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [sh.lon, sh.lat] }, properties: { id: 'KGS-' + sh.kgs, name: sh.name, typ: 'Dampfschiff', kat: 'Schiff', bew: 0, kdv: 0, gem: 'Luzern', plz: '6005 Luzern', bj: sh.bj || null, lon: sh.lon, lat: sh.lat, wp: sh.wp, wimg: sh.img, kgs: sh.kgs, ship: 1, hid: 1 } }));
      FLEET.forEach(([where, lon, lat], i) => ALL.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { id: 'FLOTTE-' + (i + 1), name: 'Historische Dampfschiffe', typ: 'Fünf Dampfschiffe der SGV', kat: 'Schiff', bew: 0, kdv: 0, gem: 'Luzern', bj: 1902, lon, lat, where, fleet: 1 } }));
      [...ALL, ...DOC].forEach(f => { const p = f.properties; p.g = f.geometry.type; p.kind = kind(p.kat); p.band = band(p); byId[p.id] = f; });
      bg.features.forEach(f => { const g = f.properties; g.name = String(g.name || '').replace(/^\[[^\]]*\]\s*/, ''); BAGR[g.id] = g.name;
        const cs = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).flat(3);
        const xs = cs.filter((_, i) => i % 2 === 0), ys = cs.filter((_, i) => i % 2 === 1);
        g.lon = (Math.min(...xs) + Math.max(...xs)) / 2; g.lat = (Math.min(...ys) + Math.max(...ys)) / 2; g.isGroup = 1;
        GRP.push(f); grpById[g.id] = f; });
      dataReady = true; tryStart();
    });

  // Ab Strassenzoom: runde Fotopins (Foto der Denkmalpflege, Rand = Baujahr-Farbe)
  const PHOTO_Z = 17, PHOTO_MAX = 60, pm = new Map(); let photoOn = false;
  function photoPins() {
    if (!window.maplibregl || !maplibregl.Marker) return;
    const on = map.getZoom() >= PHOTO_Z; photoOn = on;
    const want = new Set();
    if (on) {
      const b = map.getBounds();
      ALL.filter(f => shown(f.properties) && b.contains([f.properties.lon, f.properties.lat]))
        .sort((x, y) => (x.properties.sk || 0) - (y.properties.sk || 0)).slice(0, PHOTO_MAX)
        .forEach(f => want.add(f.properties.id));
    }
    pm.forEach((m, id) => { if (!want.has(id)) { m.remove(); pm.delete(id); } });
    want.forEach(id => {
      const p = byId[id].properties, c = colOf(p);
      if (pm.has(id)) { const el = pm.get(id).getElement(); el.style.setProperty('--c', c); el.classList.toggle('u', !!p.u); return; }
      const el = document.createElement('button'); el.type = 'button'; el.className = 'ppin' + (p.u ? ' u' : ''); el.style.setProperty('--c', c);
      el.setAttribute('aria-label', titleOf(p));
      el.innerHTML = `<span>${ICON[p.kind]}${p.fleet ? '' : `<img alt="" loading="lazy" decoding="async" onload="this.classList.add('ok')" src="https://www.geo.lu.ch/cmi/getimage.php?guid=${esc(id.toUpperCase())}" onerror="this.remove()">`}</span>`;
      el.addEventListener('click', ev => { ev.stopPropagation(); open(id); });
      try { pm.set(id, new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([p.lon, p.lat]).addTo(map)); } catch (e) {}
    });
  }
  function setup() {
    map.addSource('shapes', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addSource('pts', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterMaxZoom: 14, clusterRadius: 46 });
    // Ensembles (Baugruppen): leichte Tönung + gestrichelte Umrandung, ab Quartier-Zoom
    map.addSource('groups', { type: 'geojson', data: { type: 'FeatureCollection', features: GRP } });
    map.addLayer({ id: 'grp-fill', type: 'fill', source: 'groups', minzoom: 14.5, paint: { 'fill-color': '#FF6B1A', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 15.2, 0.07] } });
    map.addLayer({ id: 'grp-line', type: 'line', source: 'groups', minzoom: 14.5, paint: { 'line-color': '#D4520A', 'line-width': 1.4, 'line-dasharray': [3, 2], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 15.2, 0.7] } });
    map.addLayer({ id: 'fill', type: 'fill', source: 'shapes', minzoom: 16, filter: ['==', ['geometry-type'], 'Polygon'],
      paint: { 'fill-color': ['get', 'c'], 'fill-opacity': ['case', ['==', ['get', 'u'], 1], 0.25, 0.6], 'fill-outline-color': '#ffffff' } });
    map.addLayer({ id: 'lines', type: 'line', source: 'shapes', minzoom: 16, filter: ['==', ['geometry-type'], 'LineString'],
      paint: { 'line-color': ['get', 'c'], 'line-width': 4, 'line-opacity': ['case', ['==', ['get', 'u'], 1], 0.35, 0.9] } });
    map.addLayer({ id: 'clusters', type: 'symbol', source: 'pts', filter: ['has', 'point_count'],
      layout: { 'icon-image': ['concat', 'cl-', ['to-string', ['get', 'point_count']]], 'icon-allow-overlap': true } });
    map.addLayer({ id: 'pins', type: 'symbol', source: 'pts', filter: ['!', ['has', 'point_count']], maxzoom: PHOTO_Z,
      layout: { 'icon-image': ['get', 'ic'], 'icon-anchor': 'bottom', 'icon-allow-overlap': false, 'icon-padding': 0,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 14, 0.8, 17, 1], 'symbol-sort-key': ['get', 'sk'] },
      paint: { 'icon-opacity': ['case', ['==', ['get', 'u'], 1], 0.45, 1] } });

    ['fill', 'lines', 'pins'].forEach(l => {
      map.on('click', l, e => { const id = e.features[0].properties.id; if (theme) { const i = tOrder.findIndex(p => p.id === id); if (i >= 0) { goTheme(i); } } open(id); });
      map.on('mouseenter', l, () => map.getCanvas().style.cursor = 'pointer');
      map.on('mouseleave', l, () => map.getCanvas().style.cursor = '');
    });
    map.on('click', 'grp-fill', e => {
      if (map.queryRenderedFeatures(e.point, { layers: ['pins', 'clusters', 'fill', 'lines'] }).length) return; // Gebäude hat Vorrang
      openGroup(e.features[0].properties.id);
    });
    map.on('click', 'clusters', e => {
      const f = e.features[0];
      map.getSource('pts').getClusterExpansionZoom(f.properties.cluster_id).then(z => map.easeTo({ center: f.geometry.coordinates, zoom: z + 0.3 }));
    });
    map.on('moveend', list);
    map.on('moveend', photoPins); map.on('zoom', () => { if (map.getZoom() < PHOTO_Z && photoOn) photoPins(); });
    map.on('dragstart', () => { hits.hidden = true; setResults(false); if (!document.getElementById('q').value) setSearch(false); });
    applyFilter();
    legend();
    loadYears();
  }

  function applyFilter() {
    const sel = [];
    ALL.forEach(f => {
      const p = f.properties; if (p.hid || !passes(p)) return;
      const ex = existed(p); if (!ex) return;
      p.u = ex === 1 ? 1 : 0; p.c = colOf(p); p.ic = `pin|${p.c}|${p.kind}`; p.sk = (p.u ? 10 : 0) - (p.bew || 0) - (p.kdv ? 1 : 0); if (p.fleet) p.sk = -20; // Schiffssymbol nie von anderen Pins verdeckt
      sel.push(f);
    });
    if (!map.getSource('shapes')) return;
    map.getSource('shapes').setData({ type: 'FeatureCollection', features: sel });
    map.getSource('pts').setData({ type: 'FeatureCollection', features: sel.map(f => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [f.properties.lon, f.properties.lat] }, properties: f.properties })) });
    document.getElementById('topbar').classList.toggle('filtered', fBew !== 'alle' || fKdv !== '0');
    list(); photoPins();
  }

  // ---------- Legende
  let legOpen = false;
  document.getElementById('legend').addEventListener('click', e => { if (e.target.closest('#lgToggle')) { legOpen = !legOpen; legend(); } });
  function legend() {
    const lp = c => `<span class="lp" style="background:${c}"></span>`;
    const rows = mode === 'bew'
      ? [[BEW_COL[3], 'schützenswert'], [BEW_COL[2], 'erhaltenswert'], [BEW_COL[1], 'übrige']]
      : BAND_COL.map((c, i) => [c, BAND_TXT[i]]).concat([[UNK, 'unbekannt']]);
    // Legende eingeklappt: Titel + Farbband; Antippen klappt die Liste auf
    document.getElementById('legend').innerHTML = `<button type="button" class="lt" id="lgToggle" aria-expanded="${legOpen}">${mode === 'bew' ? 'Bewertung' : 'Baujahr'}<span class="lg-band">${rows.map(([c]) => `<i style="background:${c}"></i>`).join('')}</span><span class="lg-chev">${legOpen ? '▴' : '▾'}</span></button>`
      + (legOpen ? rows.map(([c, t]) => `<div class="lr">${lp(c)}${t}</div>`).join('') : '')
      + (legOpen && year !== null ? '<div class="lr" style="font-weight:600;margin-top:4px;max-width:120px">blass = Baujahr unsicher</div>' : '');
  }

  // ---------- Zeitrad: fortlaufend in Jahrzehnten, filtert die Gebäude
  const YEARS = ['heute']; for (let y = 2020; y >= 1500; y -= 10) YEARS.push(y);
  const ws = document.getElementById('wheelScroll');
  ws.innerHTML = YEARS.map((y, i) => `<button type="button" data-i="${i}">${y === 'heute' ? 'Heute' : y}</button>`).join('');
  let wIdx = 0, wRaf = 0, fT = 0;
  const setYearIdx = i => {
    i = Math.max(0, Math.min(YEARS.length - 1, i)); if (i === wIdx) return;
    wIdx = i; const y = YEARS[i]; year = y === 'heute' ? null : y;
    ws.querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', j === i));
    legend(); setHist(); document.getElementById('yrReset').hidden = !year; if (year) achYear();
    clearTimeout(fT); fT = setTimeout(applyFilter, 90);
  };
  ws.querySelector('button').classList.add('on');
  document.getElementById('yrReset').onclick = () => ws.scrollTo({ top: 0, behavior: 'smooth' });
  ws.addEventListener('scroll', () => {
    if (wRaf) return;
    wRaf = requestAnimationFrame(() => { wRaf = 0; setYearIdx(Math.round(ws.scrollTop / 40)); });
  }, { passive: true });
  ws.addEventListener('click', e => { const b = e.target.closest('button'); if (b) ws.scrollTo({ top: +b.dataset.i * 40, behavior: 'smooth' }); });

  const histBtn = document.getElementById('histBtn');
  let histKey = '';
  function setHist() {
    const h = histFor(year);
    if (h === null) { histBtn.hidden = true; histOn = false; }
    else if (h === false) { histBtn.hidden = false; histBtn.className = 'hist-btn none'; histBtn.innerHTML = 'Keine Karte<small>vor 1845</small>'; }
    else {
      histBtn.hidden = false; histBtn.className = 'hist-btn' + (histOn ? ' on' : '');
      histBtn.innerHTML = (histOn ? 'Karte ausblenden' : 'Historische Karte') + `<small>${h.label} ${h.yr}</small>`;
    }
    const want = h && histOn ? h.url : '';
    if (want === histKey) return;
    histKey = want;
    if (map.getLayer('hist')) map.removeLayer('hist');
    if (map.getSource('hist')) map.removeSource('hist');
    if (want && map.getLayer('fill')) {
      map.addSource('hist', { type: 'raster', tiles: [want], tileSize: (window.devicePixelRatio || 1) > 1.5 ? 128 : 256, maxzoom: 18, attribution: '© swisstopo' }); // Retina: Kacheln eine Stufe feiner, schärfer
      map.addLayer({ id: 'hist', type: 'raster', source: 'hist', paint: { 'raster-fade-duration': 200 } }, 'fill');
    }
  }
  histBtn.addEventListener('click', () => { if (!histFor(year)) return; histOn = !histOn; setHist(); });

  // ---------- «In deiner Nähe»: einklappbar
  const row = document.getElementById('row'), count = document.getElementById('count');
  const setResults = on => app.classList.toggle('sheet-open', on);
  setResults(true);
  document.getElementById('resultsHead').onclick = () => setResults(!app.classList.contains('sheet-open'));
  const card = (p, dd) => {
    const sub = [p.name || p.gbez ? p.typ : p.typ || p.kat, yearTxt(p)].filter(Boolean).join(' · ');
    const c = colOf(p);
    return `<button type="button" class="card" data-id="${esc(p.id)}"><div class="th${LIGHT.has(c) ? ' lt' : ''}" style="background:${c}">${ICON[p.kind]}<img loading="lazy" decoding="async" alt="" onload="this.classList.add('ok')" src="https://www.geo.lu.ch/cmi/getimage.php?guid=${esc(p.id.toUpperCase())}" onerror="if(!this.dataset.r){this.dataset.r=1;var s=this.src;setTimeout(()=>{this.src=s+'&r=1'},900)}else this.remove()"></div>
      <div class="meta">${esc(p.typ || p.kat || '')}</div><h4>${esc(titleOf(p))}</h4><p>${dd ? `<span class="dist"><i class="dir" data-b="${dd.b.toFixed(0)}" title="${DIRS[Math.round(dd.b / 45) % 8]}"></i>${fmtM(dd.d)}</span>` : esc(yearTxt(p) || p.gem)}</p></button>`;
  };
  const shown = p => !p.hid && passes(p) && existed(p);
  // «In der Nähe»: die 10 nächsten Objekte (zum Standort, sonst zur Kartenmitte) – unabhängig vom Bildausschnitt
  const NEAR_N = 10; // die 10 nächsten Objekte, ohne Distanzgrenze (Ueli 28.12.)
  let me = null, heading = null, stampWait = null;
  const distM = (a1, b1, a2, b2) => { const k = Math.PI / 180, x = (a2 - a1) * k * Math.cos((b1 + b2) / 2 * k), y = (b2 - b1) * k; return Math.sqrt(x * x + y * y) * 6371000; };
  const bearing = (a1, b1, a2, b2) => { const k = Math.PI / 180, x = (a2 - a1) * Math.cos((b1 + b2) / 2 * k), y = b2 - b1; return (Math.atan2(x, y) / k + 360) % 360; };
  const fmtM = m => m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';
  const DIRS = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
  function list() {
    if (!map.getSource('pts')) return;
    const o = me || (() => { const c = map.getCenter(); return { lon: c.lng, lat: c.lat }; })();
    document.querySelector('#resultsHead h2').textContent = theme ? 'Weitere ' + theme.title : me ? 'In deiner Nähe' : 'In der Nähe';
    if (!me && !theme && map.getZoom() < 13.5) { count.textContent = '–'; row.innerHTML = '<div class="empty">Näher heranzoomen oder Standort einschalten.</div>'; return; }
    const near = [];
    ALL.forEach(f => { const p = f.properties; if (!shown(p) || p.fleet) return; const d = distM(o.lon, o.lat, p.lon, p.lat); near.push([d, p]); });
    near.sort((x, y) => x[0] - y[0]);
    const top = near.slice(0, NEAR_N);
    row.innerHTML = top.length ? top.map(([d, p]) => card(p, me ? { d, b: bearing(o.lon, o.lat, p.lon, p.lat) } : null)).join('')
      : '<div class="empty">Keine Objekte gefunden.</div>';
    row.scrollLeft = 0; turnArrows();
  }
  function turnArrows() {
    row.querySelectorAll('.dir').forEach(el => { const b = +el.dataset.b; el.style.transform = `rotate(${(b - (heading ?? 0) + 360) % 360}deg)`; });
  }
  // Kompass (iPhone fragt einmal um Erlaubnis); ohne Kompass zeigt der Pfeil die Richtung auf der Karte (Norden oben)
  function startCompass() {
    const on = () => window.addEventListener('deviceorientation', e => {
      const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null);
      if (h == null) return; heading = h; turnArrows(); }, true);
    try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission().then(s => { if (s === 'granted') on(); }).catch(() => {}); else on(); } catch (e) {}
  }
  row.addEventListener('click', e => { const c = e.target.closest('.card'); if (c) open(c.dataset.id); });
  // Ausgewähltes Objekt auf der Karte markieren
  function mark(p) { try {
    const d = { type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: {} };
    if (!map.getSource || !map.getLayer) return;
    if (!map.getSource('sel')) { map.addSource('sel', { type: 'geojson', data: d });
      map.addLayer({ id: 'sel', type: 'circle', source: 'sel', paint: { 'circle-radius': 22, 'circle-color': 'rgba(255,107,26,.18)', 'circle-stroke-width': 3, 'circle-stroke-color': '#FF6B1A' } }, map.getLayer('clusters') ? 'clusters' : undefined); }
    else map.getSource('sel').setData(d);
  } catch (e) {} }

  // ---------- Mein Standort
  const locBtn = document.getElementById('locBtn'), toast = document.getElementById('toast');
  let toastT = 0, watchId = null, firstFix = true;
  const say = t => { toast.textContent = t; toast.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => toast.hidden = true, 4500); };
  const inArea = (lon, lat) => lon > 7.83 && lon < 8.52 && lat > 46.77 && lat < 47.29;
  function showMe(lon, lat, acc) {
    const pt = { type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { acc: acc || 30 } };
    if (!map.getSource('me')) {
      map.addSource('me', { type: 'geojson', data: pt });
      map.addLayer({ id: 'me-acc', type: 'circle', source: 'me', paint: { 'circle-color': '#FF6B1A', 'circle-opacity': 0.12,
        'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 10, ['/', ['get', 'acc'], 150], 20, ['*', ['get', 'acc'], 6.8]] } });
      map.addLayer({ id: 'me', type: 'circle', source: 'me', paint: { 'circle-color': '#FF6B1A', 'circle-radius': 7, 'circle-stroke-width': 3, 'circle-stroke-color': '#fff' } });
    } else map.getSource('me').setData(pt);
  }
  let auto = false;
  function locate(isAuto) {
    if (!navigator.geolocation) { if (isAuto) goHome(); else say('Dieses Gerät gibt keinen Standort an.'); return; }
    auto = isAuto; locBtn.classList.add('busy'); firstFix = true;
    if (!isAuto) startCompass();
    const fallback = isAuto ? setTimeout(() => { if (firstFix) { firstFix = false; goHome(); } }, 7000) : 0;
    watchId = navigator.geolocation.watchPosition(pos => {
      const { longitude: lon, latitude: lat, accuracy } = pos.coords;
      locBtn.classList.remove('busy'); locBtn.classList.add('on');
      showMe(lon, lat, accuracy);
      const moved = !me || distM(me.lon, me.lat, lon, lat) > 15;
      if (inArea(lon, lat)) { me = { lon, lat }; if (moved) list(); if (openId && byId[openId]) stampBtn(byId[openId].properties);
        if (stampWait && stampWait === openId) { stampWait = null; document.getElementById('dStamp').click(); } }
      if (firstFix) {
        firstFix = false; clearTimeout(fallback);
        if (!inArea(lon, lat)) { say('Du bist ausserhalb des Kantons Luzern. Die App zeigt nur Gebäude im Kanton.'); if (auto) goHome(); return; }
        if (auto) { map.jumpTo({ center: [lon, lat], zoom: 14.5 }); setTimeout(() => map.easeTo({ center: [lon, lat], zoom: 17, duration: 1300 }), 250); }
        else map.flyTo({ center: [lon, lat], zoom: Math.max(map.getZoom(), 17), duration: 1400 });
      }
    }, err => {
      clearTimeout(fallback);
      locBtn.classList.remove('busy', 'on');
      if (watchId !== null) navigator.geolocation.clearWatch(watchId); watchId = null; me = null;
      if (auto) { if (firstFix) { firstFix = false; goHome(); } return; }
      say(err.code === 1 ? 'Standort nicht freigegeben. Du kannst ihn in den Einstellungen des Browsers erlauben.' : 'Standort nicht gefunden. Bitte nochmals versuchen.');
    }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 });
  }
  // Ohne Standort: Luzerner Altstadt, mit kurzer Zoombewegung
  function goHome() { map.easeTo({ center: [8.3062, 47.0518], zoom: 16.3, duration: 1300 }); }
  // Erst erklären, dann fragen (Entscheid wird gemerkt)
  function autoStart() {
    let c = null; try { c = localStorage.getItem('locChoice'); } catch (e) {}
    if (c === 'yes') return setTimeout(() => locate(true), 350);
    if (c === 'no') return goHome();
    const ask = document.getElementById('locAsk'); ask.hidden = false;
    const done = yes => { ask.hidden = true; try { localStorage.setItem('locChoice', yes ? 'yes' : 'no'); } catch (e) {} if (yes) locate(true); else goHome(); };
    document.getElementById('locYes').onclick = () => done(true);
    document.getElementById('locNo').onclick = () => done(false);
  }
  locBtn.onclick = () => {
    if (watchId !== null && !auto) { navigator.geolocation.clearWatch(watchId); watchId = null; me = null; locBtn.classList.remove('on'); list(); return; }
    if (watchId !== null) { navigator.geolocation.clearWatch(watchId); watchId = null; }
    locate(false);
  };

  // ---------- Menüs ein-/ausblenden
  document.getElementById('cleanBtn').onclick = () => { app.classList.toggle('clean'); hits.hidden = true; };

  // ---------- Detail
  const sheet = document.getElementById('sheet');
  // Würdigung, Baujahr, Epoche: live aus dem öffentlichen Dienst der Webkarte Kulturgüter (Kanton Luzern)
  const DP_URL = 'https://svc.geo.lu.ch/geoshare2/rest/services/managed/WKKULDEN_COL_V1_MP/MapServer/';
  const DP_LAYERS = { Polygon: 12, MultiPolygon: 12, Point: 10, LineString: 11, MultiLineString: 11 };
  // Informationen einmal geladener Objekte im Gerät behalten (1 Woche)
  const DP_KEY = 'dpInfo-v1'; let dpCache = {}, dpT = Date.now();
  try { const c = JSON.parse(localStorage.getItem(DP_KEY) || 'null'); if (c && Date.now() - c.t < 7 * 864e5) { dpCache = c.d; dpT = c.t; } } catch (e) {}
  let dpSaveT = 0; const dpSave = () => { clearTimeout(dpSaveT); dpSaveT = setTimeout(() => {
    try { const ks = Object.keys(dpCache); if (ks.length > 1500) ks.slice(0, ks.length - 1500).forEach(k => delete dpCache[k]);
      localStorage.setItem(DP_KEY, JSON.stringify({ t: dpT, d: dpCache })); } catch (e) {} }, 800); };
  let dpSeq = 0;
  function jsonp(url, ms) {
    return new Promise((res, rej) => {
      const cb = '__dp' + (++dpSeq), s = document.createElement('script');
      const t = setTimeout(() => { cleanup(); rej(new Error('timeout')); }, ms);
      const cleanup = () => { clearTimeout(t); delete window[cb]; s.remove(); };
      window[cb] = d => { cleanup(); res(d); };
      s.onerror = () => { cleanup(); rej(new Error('load')); };
      s.src = url + '&callback=' + cb; document.head.appendChild(s);
    });
  }
  // Baujahre der Denkmalpflege für alle Objekte: einmal laden, eine Woche auf dem Gerät merken
  const YEARS_KEY = 'dpYears-v3', WEEK = 7 * 864e5;
  // Regel 28.12.: Objekte ohne Info-Text der Denkmalpflege werden nicht gezeigt
  function hideEmpty(ids, complete) {
    if (!ids) return; const s = new Set(ids);
    const before = ALL.length; ALL = ALL.filter(f => !s.has(f.properties.id));
    // «Dokumentation» bleibt ausgeblendet: diese Objekte fehlen im Kartendienst des Kantons, es gibt keinen Infotext (geprüft 29.12.)
    if (ALL.length !== before) applyFilter();
  }
  function applyYears(d) {
    let n = 0;
    ALL.forEach(f => { const p = f.properties, y = d[p.id]; if (y) { if (p.bjReg === undefined) p.bjReg = p.bj || null; p.bj = y; p.band = band(p); n++; } });
    if (n) { applyFilter(); legend(); }
    return n;
  }
  function loadYears() {
    try { const c = JSON.parse(localStorage.getItem(YEARS_KEY) || 'null'); if (c && Date.now() - c.t < WEEK) { applyYears(c.d); hideEmpty(c.e, true); return; } } catch (e) {}
    const qe = l => jsonp(`${DP_URL}${l}/query?where=${encodeURIComponent("WUERDIGUNG IS NULL OR WUERDIGUNG=''")}&outFields=OBJE_ID&returnGeometry=false&f=json`, 30000);
    const empty = Promise.allSettled([12, 10, 11].map(qe)).then(rs => { const e = []; let ok = true;
      rs.forEach(r => { if (r.status === 'fulfilled' && r.value && r.value.features) r.value.features.forEach(ft => { if (ft.attributes.OBJE_ID) e.push(ft.attributes.OBJE_ID.replace(/[{}]/g, '').toUpperCase()); }); else ok = false; });
      hideEmpty(e, ok); return ok ? e : null; });
    const q = l => jsonp(`${DP_URL}${l}/query?where=BAUJAHR%3E0&outFields=OBJE_ID,BAUJAHR&returnGeometry=false&f=json`, 30000);
    Promise.allSettled([12, 10, 11].map(q)).then(rs => {
      const d = {};
      rs.forEach(r => { if (r.status === 'fulfilled' && r.value && r.value.features) r.value.features.forEach(ft => {
        const a = ft.attributes; if (a.OBJE_ID && a.BAUJAHR) d[a.OBJE_ID.replace(/[{}]/g, '').toUpperCase()] = a.BAUJAHR; }); });
      if (!Object.keys(d).length) return;
      applyYears(d);
      empty.then(e => { if (e) try { localStorage.setItem(YEARS_KEY, JSON.stringify({ t: Date.now(), d, e })); } catch (x) {} });
    });
  }
  function fetchDP(p) {
    if (dpCache[p.id]) return Promise.resolve(dpCache[p.id]);
    const lyr = DP_LAYERS[p.g] ?? 12;
    const q = `${DP_URL}${lyr}/query?where=${encodeURIComponent("OBJE_ID='{" + p.id.toUpperCase() + "}'")}`
      + '&outFields=WUERDIGUNG,BAUJAHR,PRAEZISIERUNG,STR_NAME,ORT_NAME,INVENT,BAGR_NAME,BILDNUMMER,BILDTEXT&returnGeometry=false&f=json';
    return jsonp(q, 8000).then(d => {
      const a = d && d.features && d.features[0] ? d.features[0].attributes : {};
      if (a && Object.keys(a).length) { dpCache[p.id] = a; dpSave(); } return a;
    });
  }
  function chips(p, dp) {
    const bj = dp && (dp.PRAEZISIERUNG || dp.BAUJAHR) ? String(dp.PRAEZISIERUNG || dp.BAUJAHR) : yearTxt(p);
    document.getElementById('dChips').innerHTML = [['Baujahr', bj], ['Kategorie', p.kat]]
      .filter(x => x[1]).map(([k, v]) => `<div class="chip"><span>${k}</span>${esc(v)}</div>`).join('');
  }
  let openId = null;
  function loadDP(p) {
    const w = document.getElementById('dWuerd'), ws = document.getElementById('dWsrc');
    w.className = 'wait sk'; w.textContent = 'Information wird geladen …'; ws.textContent = '';
    fetchDP(p).then(dp => {
      if (openId !== p.id) return;
      chips(p, dp);
      if (dp.STR_NAME && !(p.name || p.gbez)) document.getElementById('dTitle').textContent = dp.STR_NAME;
      if (dp.STR_NAME && (p.name || p.gbez)) document.getElementById('dSub').textContent = dp.STR_NAME + ', ' + (p.plz || dp.ORT_NAME || p.gem);
      if (!dp.BILDNUMMER && photoSrc === 'dp') { // kein Foto der Denkmalpflege
        photoSrc = ''; photos = []; app.classList.remove('photo'); const img = document.getElementById('heroImg'); img.hidden = true; img.removeAttribute('src');
        document.getElementById('heroCredit').hidden = true; const tag = document.getElementById('heroTag'); tag.hidden = false; tag.textContent = 'Foto folgt';
      }
      if (dp.WUERDIGUNG) { w.className = ''; w.textContent = dp.WUERDIGUNG.trim(); ws.textContent = 'Denkmalpflege Kanton Luzern'; }
      else { w.className = 'wait'; w.textContent = 'Zu diesem Objekt gibt es noch keine Information.'; }
      const inv = document.getElementById('dInv');
      const kl = inv.querySelector('.kgs-line'); // Zeile zum Bundesinventar behalten
      inv.innerHTML = dp.INVENT ? '<b>Verzeichnet in:</b> ' + esc(dp.INVENT.split(';').map(s => s.split(' / ')[0].trim()).join(', ')) + '.' : '';
      if (kl) inv.appendChild(kl); inv.hidden = !inv.innerHTML;
    }).catch(() => {
      if (openId !== p.id) return;
      w.className = 'wait'; w.textContent = 'Information konnte nicht geladen werden. Bitte später nochmals versuchen.';
    });
  }
  // Objekte ohne Information der Denkmalpflege: Text aus Wikipedia, Foto aus Wikimedia Commons
  const stripTags = h => { const d = document.createElement('div'); d.innerHTML = h || ''; return (d.textContent || '').trim(); };
  function loadWiki(p) {
    const w = document.getElementById('dWuerd'), ws = document.getElementById('dWsrc'), tag = document.getElementById('heroTag');
    document.querySelector('.clabel').textContent = 'Aus Wikipedia';
    if (p.ship) { document.getElementById('dSub').textContent = 'Unterwegs auf dem Vierwaldstättersee. Tippe auf ein Schiff:'; document.querySelector('.clabel').textContent = p.name.replace('Dampfschiff ', '') + ' · aus Wikipedia'; }
    w.className = 'wait sk'; w.textContent = 'Information wird geladen …'; ws.textContent = '';
    fetch('https://de.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(p.wp.replace(/ /g, '_'))).then(r => r.json()).then(d => {
      if (openId !== p.id) return;
      if (d && d.extract) { w.className = ''; w.textContent = d.extract;
        const url = 'https://de.wikipedia.org/wiki/' + encodeURIComponent(p.wp.replace(/ /g, '_'));
        ws.innerHTML = `Wikipedia, Artikel «<a href="${esc(url)}" target="_blank" rel="noopener">${esc(d.title || p.wp)}</a>», Lizenz <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.de" target="_blank" rel="noopener">CC BY-SA 4.0</a>`; }
      else { w.className = 'wait'; w.textContent = 'Zu diesem Objekt gibt es noch keine Information.'; }
    }).catch(() => { if (openId === p.id) { w.className = 'wait'; w.textContent = 'Information konnte nicht geladen werden. Bitte später nochmals versuchen.'; } });
    if (!p.wimg) { tag.textContent = 'Foto folgt'; return; }
    fetch('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=900&titles=' + encodeURIComponent('File:' + p.wimg))
      .then(r => r.json()).then(d => { if (openId !== p.id) return;
        const pg = Object.values((d.query || {}).pages || {})[0] || {}, ii = (pg.imageinfo || [])[0], md = ii && ii.extmetadata || {};
        const lic = md.LicenseShortName && md.LicenseShortName.value, who = stripTags(md.Artist && md.Artist.value);
        if (!ii || !lic) { tag.textContent = 'Foto folgt'; return; } // ohne Lizenzangabe kein Foto
        showPhoto(p, ii.thumburl || ii.url, `Foto: ${esc(who || 'unbekannt')}, ${esc(lic)}, <a href="${esc(ii.descriptionurl || '')}" target="_blank" rel="noopener">Wikimedia Commons</a>`, 'commons'); })
      .catch(() => { if (openId === p.id) tag.textContent = 'Foto folgt'; });
  }
  // Foto der Denkmalpflege
  let photoSrc = '', photos = [], lbIdx = 0;
  // Vollbild: vorbereitet für mehrere Fotos pro Objekt (Wischen links/rechts, Punkte), zeigt derzeit eines
  const lb = document.getElementById('lightbox'), lbImg = document.getElementById('lbImg');
  function lbShow(i) {
    lbIdx = (i + photos.length) % photos.length; const ph = photos[lbIdx];
    lbImg.src = ph.src; document.getElementById('lbCap').innerHTML = `<b>${esc(ph.title)}</b>${ph.credit}`;
    const dots = document.getElementById('lbDots'); dots.hidden = photos.length < 2;
    dots.innerHTML = photos.map((_, j) => `<i class="${j === lbIdx ? 'on' : ''}"></i>`).join('');
  }
  function lbOpen() { if (!photos.length) return; lbShow(0); lb.classList.add('open'); lb.setAttribute('aria-hidden', 'false'); pushLayer('lb'); }
  function lbClose() { lb.classList.remove('open'); lb.setAttribute('aria-hidden', 'true'); lbImg.style.transform = ''; }
  document.getElementById('hero').addEventListener('click', e => { if (e.target.closest('a') || !app.classList.contains('photo')) return; lbOpen(); });
  document.getElementById('lbClose').onclick = e => { e.stopPropagation(); popOr('lb', lbClose); };
  let tx = 0, ty = 0, moved = false;
  lb.addEventListener('touchstart', e => { const t = e.touches[0]; tx = t.clientX; ty = t.clientY; moved = false; }, { passive: true });
  lb.addEventListener('touchmove', e => { const t = e.touches[0], dy = t.clientY - ty; if (Math.abs(t.clientX - tx) > 10 || Math.abs(dy) > 10) moved = true; if (dy > 0) lbImg.style.transform = `translateY(${dy}px)`; }, { passive: true });
  lb.addEventListener('touchend', e => {
    const t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty; lbImg.style.transform = '';
    if (dy > 80 && Math.abs(dy) > Math.abs(dx)) return popOr('lb', lbClose);
    if (photos.length > 1 && Math.abs(dx) > 50) return lbShow(lbIdx + (dx < 0 ? 1 : -1));
    if (!moved) popOr('lb', lbClose);
  });
  lb.addEventListener('click', e => { if (!('ontouchstart' in window) && e.target !== lbImg) popOr('lb', lbClose); });
  document.addEventListener('keydown', e => { if (!lb.classList.contains('open')) return; if (e.key === 'Escape') popOr('lb', lbClose); if (e.key === 'ArrowRight') lbShow(lbIdx + 1); if (e.key === 'ArrowLeft') lbShow(lbIdx - 1); });
  function showPhoto(p, src, creditHtml, kind) {
    if (openId !== p.id || photoSrc === 'dp') return;
    const img = document.getElementById('heroImg'), cr = document.getElementById('heroCredit'), tag = document.getElementById('heroTag');
    photoSrc = kind;
    img.onload = () => { if (openId !== p.id) return; img.hidden = false; tag.hidden = true; cr.innerHTML = creditHtml; cr.hidden = false;
      photos = [{ src: img.src, credit: creditHtml, title: titleOf(p) }]; app.classList.add('photo'); };
    let tries = 0;
    img.onerror = () => { // Bildserver des Kantons antwortet manchmal nicht: bis zu 2× nachladen
      if (openId !== p.id || photoSrc !== kind) return;
      if (tries++ < 2) { setTimeout(() => { if (openId === p.id) img.src = src + (src.includes('?') ? '&' : '?') + 'r=' + tries; }, 700 * tries); return; }
      photoSrc = ''; tag.textContent = 'Foto nicht verfügbar'; };
    img.src = src;
  }
  // «Mehr erfahren» – Zuordnung Bauinventar ↔ Kulturgüterschutz-Inventar des Bundes (KGS), Regel 29.12.
  // Das KGS ist die Brücke zu Wikidata (KGS-Nr. = P381) → Wikipedia, HLS, Personen.
  // Kompromiss (Arbeitstabelle): Zuordnung über Lage + Adresse oder Lage + markanten Namen; Sonderfälle einzeln.
  //  1. höchstens 60 m Abstand, gleiche Gemeinde
  //  2. gleiche Adresse (tolerant) ODER gemeinsames markantes Namenswort / Heiligenname («St. Urban»)
  //  3. nicht, wenn der Name «bei, beim, vor …» enthält (Nachbarbau)
  //  4. pro KGS-Eintrag nur ein Bau: zuerst Adresse+Name, dann Name, dann Adresse (nur Adresse bei mehreren Kandidaten nur bis 15 m)
  //  5. Ersatz: Ensemble, wenn kein Bau passt, der KGS-Punkt in der Ensemble-Fläche liegt, der Name passt und der Eintrag eine Anlage ist
  // Objekte mit Text aus Wikipedia statt von der Denkmalpflege (Ueli 29.12.) – von Hand bestätigte Liste:
  // automatische Suche (Wikipedia-Artikel ≤ 100 m + gleiches Namenswort) ergab 8 Treffer, davon 4 falsch → nur die richtigen übernommen.
  const WP_EXTRA = {
    'DDB0DA38-B96C-4602-A553-CB52F4ECEFDC': { wp: 'Kultur- und Kongresszentrum Luzern', wimg: 'Luzern asv2022-10 Kultur- und Kongresszentrum.jpg' },
    'CA4ADF9D-589E-47EC-A618-BAE1211B9575': { wp: 'Bahnhof Luzern', wimg: 'Luzern asv2022-10 Bahnhof img1.jpg' },
    '700301CF-5BA2-432D-B069-47FB4F4D4D53': { wp: 'Seebrücke Luzern', wimg: 'Seebrücke Reuss Luzern LU 20170319-jag9889.jpg' },
    'A43AA8CA-F027-434C-B57C-93B4CE8A6C38': { wp: 'Schweizerische Vogelwarte Sempach' },
    '7794F9DA-587D-43C4-8622-999BDE7B3C1D': { wp: 'Hans Erni Museum' },
    'B18A592C-1536-4914-B57F-0CAE86442079': { wp: 'Verkehrshaus der Schweiz', wimg: '00 9020 Luzern (CH) - Verkehrshaus.jpg' } // Sonderfall (Ueli 29.12.): im Bauinventar nur «Schienenhallen II/III»
  };
  // Dampfschiffe aus dem Bundesinventar (KGS), Winterliegeplatz Werft SGV; Lage entlang der Stege verteilt (ungefähr)
  const SHIPS = [['3721', 'Dampfschiff Gallia', 'Gallia (Schiff, 1913)', 'DS GALLIA 007p.jpg', 1913], ['3722', 'Dampfschiff Schiller', 'Schiller (Schiff, 1906)', 'Schiller1.jpg', 1906],
    ['3723', 'Dampfschiff Stadt Luzern', 'Stadt Luzern (Schiff, 1928)', 'Stadtluzern1.jpg', 1928], ['3724', 'Dampfschiff Unterwalden', 'Unterwalden (Schiff, 1902)', 'Unterwalden 2011 6.jpg', 1902],
    ['3725', 'Dampfschiff Uri', 'Uri (Schiff)', 'Dampfschiff Uri in Luzern.JPG', null]]
    .map(([kgs, name, wp, img, bj], i) => ({ kgs, name, wp, img, bj, lon: 8.316422, lat: 47.048471 })); // Standard: Werft SGV; beim Antippen eines Schiffssymbols dessen Ort
  // Ein Schiffssymbol an mehreren Orten, alle öffnen dieselbe Karte mit den fünf Schiffen (Ueli 30.12.). Lage der Stege: BAV-Haltestellen (geo.admin.ch)
  const FLEET = [['Steg Verkehrshaus-Lido', 8.33360, 47.05062], ['Landungsbrücke 1, Bahnhofquai', 8.31015, 47.05167], ['Werft SGV', 8.316422, 47.048471], ['Seebecken', 8.3253, 47.0496],
    ['Weggis', 8.43322, 47.03100], ['Vitznau', 8.48192, 47.00979], ['Hertenstein', 8.40364, 47.02635], ['Greppen', 8.42650, 47.05595], ['Meggenhorn', 8.35410, 47.03345], ['Kastanienbaum', 8.34150, 47.00800],
    ['Meggen', 8.37995, 47.04420]]; // auf dem Wasser vor dem Steg, nach Uelis Bildern vom 30.12.
  let lastShip = 'KGS-3721';
  const KGS_SPECIAL = [ // Sonderfälle, einzeln entschieden (Ueli 28./29.12.)
    { kgs: '3855', objs: ['F2733142-8764-4908-9A2B-1C7931A4F5BA', '91A8DD8E-F1BD-4FA6-B23B-D4AF4C9F2252'], grp: '5CE8F27B-AEB4-4034-A28B-B992037165AF' }, // Kloster St. Urban: auch bei der Klosterkirche (Chor, Schiff)
    { kgs: '3729', objs: ['AC3D2C28-67AA-4783-BB0D-5FB5A57701EC'] } // Wasserturm: im KGS zusammen mit der Kapellbrücke
  ];
  const KGS_KEY = 'kgsLU-v1';
  const lv95 = (E, N) => { const y = (E - 2600000) / 1e6, x = (N - 1200000) / 1e6;
    return [(2.6779094 + 4.728982 * y + 0.791484 * y * x + 0.1306 * y * x * x - 0.0436 * y ** 3) * 100 / 36,
      (16.9023892 + 3.238272 * x - 0.270978 * y * y - 0.002528 * x * x - 0.0447 * y * y * x - 0.0140 * x ** 3) * 100 / 36]; };
  const meters = (a, b) => Math.hypot((a[0] - b[0]) * Math.cos(b[1] * Math.PI / 180) * 111320, (a[1] - b[1]) * 111320);
  const normAdr = s => (s || '').toLowerCase().replace(/str\.(?=\s|$)/g, 'strasse').replace(/(\d+[a-z]?)\.\d+\b/g, '$1').replace(/[^a-z0-9äöüéè]/g, '');
  const KGS_STOP = new Set(('kirche kapelle pfarrkirche wohnhaus bauernhaus gebäude strasse brücke schulhaus luzern ehemalige ehemaliger ehemaliges ehemals '
    + 'speicher kloster schloss hotel restaurant gasthaus wirtschaft villa scheune ökonomiegebäude pfarrhaus friedhof brunnen '
    + 'katholische reformierte christkatholische anlage gebäuden nebengebäude nebengebäuden mitsamt sowie inklusive heiligen '
    + 'kirchenschatz sakristei mittelalterliche mittelalterlicher burgruine wohnteil ökonomieteil stöckli bauernhof landsitz kaplanei pfrundhaus beinhaus').split(' '));
  const kWords = s => { const t = (s || '').toLowerCase(), set = new Set(t.replace(/-/g, '').split(/[^a-zäöüéèàâ]+/).filter(w => w.length >= 6 && !KGS_STOP.has(w)));
    for (const m of t.matchAll(/\bst(?:\.\s*|\s+)([a-zäöü]{3,})/g)) set.add('st_' + m[1]); return set; };
  const kMatch = (A, B) => [...A].some(a => [...B].some(b => a === b || (a.length >= 7 && b.includes(a)) || (b.length >= 7 && a.includes(b))));
  const NEAR_RX = /\b(bei|beim|vor|neben|gegenüber|hinter|unterhalb|oberhalb|nahe|südl|nördl|östl|westl|südlich|nördlich|östlich|westlich)\b/i;
  const ANLAGE_RX = /kloster|stift|schloss|kommende|komturei|friedhof|anlage/i;
  const expandAdr = list => (list || '').split(/[;,]\s*(?=\D)/).flatMap(x => { x = x.trim();
    const m = x.match(/^(.*?)(\d[\d\w.\s,\-]*)$/); if (!m) return [normAdr(x)];
    return m[2].split(/\s*,\s*/).flatMap(n => { const r = n.match(/^(\d+)\s*-\s*(\d+)$/);
      if (r && +r[2] - +r[1] <= 20) { const a = []; for (let i = +r[1]; i <= +r[2]; i++) a.push(normAdr(m[1] + i)); return a; }
      return [normAdr(m[1] + n)]; }); });
  const inPoly = (pt, geom) => { const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : [];
    return polys.some(poly => { let c = false; const r = poly[0]; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j];
      if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c; } return c; }); };
  const gemOf = g => (g || '').replace(/\s*\(.*\)$/, '');
  function buildKgsMap(list) {
    const objs = {}, grps = {}, anl = {}, cands = Object.values(byId).map(f => f.properties);
    list.forEach(a => {
      const pt = lv95(a.x, a.y), aw = kWords(a.beschreibung), adrs = expandAdr(a.adresse_list), gems = [gemOf(a.gemeinde), gemOf(a.ehemaligegemeinde)];
      const ok = cands.filter(p => gems.includes(p.gem) && !NEAR_RX.test(p.name || '')).map(p => ({ p, d: meters([p.lon, p.lat], pt) })).filter(c => c.d <= 60)
        .map(c => Object.assign(c, { ra: !!(c.p.adr && adrs.includes(normAdr(c.p.adr))), rn: kMatch(kWords(c.p.name), aw) })).filter(c => c.ra || c.rn)
        .sort((x, y) => ((y.ra && y.rn) - (x.ra && x.rn)) || (y.rn - x.rn) || (x.d - y.d));
      if (ok.length > 1 && !ok[0].rn && ok[0].d > 15) ok.splice(0); // nur Adresse, mehrere Kandidaten, keiner nah: unsicher
      if (ok.length) { objs[ok[0].p.id] = a; return; }
      if (!ANLAGE_RX.test(a.beschreibung || '')) return;
      const g = GRP.find(f => gems.includes(f.properties.gem) && f.geometry && inPoly(pt, f.geometry) && kMatch(kWords(f.properties.name), aw));
      if (g) grps[g.properties.id] = a;
    });
    SHIPS.forEach(sh => { const a = list.find(x => String(x.kgs_nr).replace(/\D/g, '') === sh.kgs); if (a) objs['KGS-' + sh.kgs] = a; });
    KGS_SPECIAL.forEach(s => { const a = list.find(x => String(x.kgs_nr).replace(/\D/g, '') === s.kgs); if (!a) return;
      (s.objs || []).forEach(id => { objs[id] = a; if (s.grp) anl[id] = 1; }); if (s.grp) grps[s.grp] = a; });
    return { objs, grps, anl };
  }
  let kgsMapP = null;
  function kgsMap() {
    if (kgsMapP) return kgsMapP;
    let cached = null; try { cached = JSON.parse(localStorage.getItem(KGS_KEY) || 'null'); } catch (e) {}
    const listP = cached && Date.now() - cached.t < WEEK ? Promise.resolve(cached.l)
      : fetch('https://api3.geo.admin.ch/rest/services/api/MapServer/find?layer=ch.babs.kulturgueter&searchField=kanton&searchText=LU&contains=false&returnGeometry=false&lang=de')
        .then(r => r.json()).then(j => { const l = (j.results || []).map(r => r.attributes).filter(a => a && a.kanton === 'LU' && !/^(Sammlungen|Archäolog)/.test(a.objektart_de_list || ''))
          .map(a => ({ kgs_nr: a.kgs_nr, beschreibung: a.beschreibung, kgs_kategorie: a.kgs_kategorie, gemeinde: a.gemeinde, ehemaligegemeinde: a.ehemaligegemeinde, adresse_list: a.adresse_list, weblinks_list: a.weblinks_list, x: a.x, y: a.y }));
          if (l.length) try { localStorage.setItem(KGS_KEY, JSON.stringify({ t: Date.now(), l })); } catch (e) {}
          return l; });
    kgsMapP = listP.then(buildKgsMap).catch(e => { kgsMapP = null; throw e; });
    return kgsMapP;
  }
  // Wikidata über die KGS-Nummer (P381), ohne SPARQL: Suche + Entitäten
  const WD = 'https://www.wikidata.org/w/api.php?format=json&origin=*&';
  const wdGet = q => fetch(WD + q).then(r => r.json());
  const claimIds = (ent, p) => ((ent.claims || {})[p] || []).map(c => c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value).filter(Boolean);
  function fetchWDbyKGS(nr) {
    const forms = [...new Set([nr, nr.padStart(5, '0')])];
    return Promise.all(forms.map(f => wdGet('action=query&list=search&srlimit=3&srsearch=' + encodeURIComponent('haswbstatement:P381=' + f))))
      .then(rs => { const ids = [...new Set(rs.flatMap(r => ((r.query || {}).search || []).map(x => x.title)))]; if (ids.length !== 1) return []; // nur bei genau einem Treffer
        return wdGet('action=wbgetentities&props=claims|sitelinks&sitefilter=dewiki&ids=' + ids[0]).then(d => {
          const ent = (d.entities || {})[ids[0]] || {}, rows = [];
          const wp = ent.sitelinks && ent.sitelinks.dewiki ? 'https://de.wikipedia.org/wiki/' + encodeURIComponent(ent.sitelinks.dewiki.title.replace(/ /g, '_')) : null;
          const hls = claimIds(ent, 'P902')[0];
          rows.push({ wp: wp && { value: wp }, hls: hls && { value: hls } });
          const who = [...claimIds(ent, 'P88').map(v => [v.id, 'Bauherr']), ...claimIds(ent, 'P84').map(v => [v.id, 'Architekt']), ...claimIds(ent, 'P170').map(v => [v.id, 'Künstler'])].slice(0, 6);
          if (!who.length) return rows;
          return wdGet('action=wbgetentities&props=claims|labels|sitelinks&sitefilter=dewiki&languages=de&ids=' + who.map(w => w[0]).join('|')).then(d2 => {
            who.forEach(([id, role]) => { const w = (d2.entities || {})[id] || {}, h = claimIds(w, 'P902')[0], sl = w.sitelinks && w.sitelinks.dewiki;
              if (h || sl) rows.push({ who: { value: id }, whoHls: h && { value: h }, whoWp: sl && 'https://de.wikipedia.org/wiki/' + encodeURIComponent(sl.title.replace(/ /g, '_')), whoLabel: { value: ((w.labels || {}).de || {}).value || '' }, role }); });
            return rows; });
        }); });
  }
  const ROLE_ORDER = { Bauherr: 0, Architekt: 1, 'Künstler': 2 };
  function loadLinks(key, isGroup) {
    const box = document.getElementById('dMore'), cur = isGroup ? 'G:' + key : key;
    box.hidden = true; box.innerHTML = '';
    kgsMap().then(m => {
      const k = isGroup ? m.grps[key] : m.objs[key];
      if (openId !== cur || !k) return;
      const zu = isGroup || m.anl[key] ? 'zur Anlage' : 'zum Gebäude';
      const nr = String(k.kgs_nr || '').replace(/\D/g, '');
      const wpKgs = (k.weblinks_list || '').split(',').map(s => s.trim()).find(s => /^https?:\/\/de\.wikipedia\.org\//.test(s)); // nur deutsche Wikipedia
      const wpLine = url => `<button type="button" class="wp-toggle" data-url="${esc(url)}">Wikipedia <span class="chev">›</span></button><span class="src">Artikel ${zu} · Einleitung zum Aufklappen</span><div class="wp-text" hidden></div>`;
      const render = (wp, extra) => { if (openId !== cur) return;
        if (!wp && !(extra || []).length) { box.hidden = true; return; }
        box.innerHTML = '<div class="slabel">Mehr erfahren</div>' + [wp ? wpLine(wp) : null, ...(extra || [])].filter(Boolean).map(l => `<div class="more">${l}</div>`).join(''); box.hidden = false; };
      const inv = document.getElementById('dInv'); const kcat = (k.kgs_kategorie || '').split('.')[0];
      inv.insertAdjacentHTML('beforeend', `<div class="kgs-line">Kulturgüterschutz-Inventar des Bundes: «${esc(k.beschreibung || '')}», KGS-Nr. ${esc(nr)}, Kategorie ${esc(kcat)}${kcat === 'A' ? ' (nationale Bedeutung)' : kcat === 'B' ? ' (regionale Bedeutung)' : ''}.</div>`); inv.hidden = false;
      const own = !isGroup && byId[key] && byId[key].properties.wp; // Text kommt schon aus Wikipedia
      const wp0 = wpKgs && !own ? wpKgs.replace(/^http:/, 'https:') : null;
      render(wp0);
      if (!nr) return;
      fetchWDbyKGS(nr).then(rows => {
        const extra = [], seen = new Set(); let wp = wp0;
        rows.forEach(b => {
          if (!wp && b.wp && !own) wp = b.wp.value;
          if (b.hls && !seen.has('hls')) { seen.add('hls'); extra.push([-1, `<a href="https://hls-dhs-dss.ch/de/articles/${esc(b.hls.value)}/" target="_blank" rel="noopener">Historisches Lexikon der Schweiz</a><span class="src">Artikel ${zu} · Link</span>`]); }
          if (b.who && !seen.has(b.who.value)) { seen.add(b.who.value);
            const ls = [b.whoHls && `<a href="https://hls-dhs-dss.ch/de/articles/${esc(b.whoHls.value)}/" target="_blank" rel="noopener">HLS</a>`, b.whoWp && `<a href="${esc(b.whoWp)}" target="_blank" rel="noopener">Wikipedia</a>`].filter(Boolean).join(' · ');
            extra.push([ROLE_ORDER[b.role] ?? 3, `<span class="who">${esc(b.role)}: <b>${esc(b.whoLabel ? b.whoLabel.value : '')}</b></span><span class="src">Person · ${ls}</span>`]); }
        });
        const ex = extra.sort((x, y) => x[0] - y[0]).map(x => x[1]);
        if (wp || ex.length) render(wp, ex);
      }).catch(() => {});
    }).catch(() => {});
  }
  // Wikipedia-Einleitung aufklappen (Kurzfassung von Wikipedia, CC BY-SA)
  const wpCache = {};
  document.getElementById('dMore').addEventListener('click', e => {
    const t = e.target.closest('.wp-toggle'); if (!t) return;
    const box = t.parentElement.querySelector('.wp-text'), open = box.hidden; box.hidden = !open; t.classList.toggle('open', open);
    if (!open || box.dataset.done) return;
    const url = t.dataset.url, title = decodeURIComponent(url.split('/wiki/')[1] || '');
    box.innerHTML = '<p class="wait">Wird geladen …</p>';
    (wpCache[title] ? Promise.resolve(wpCache[title]) : fetch('https://de.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title)).then(r => r.json()))
      .then(d => { wpCache[title] = d; box.dataset.done = 1;
        box.innerHTML = d && d.extract ? `<p>${esc(d.extract)}</p><div class="wp-foot"><a href="${esc(url)}" target="_blank" rel="noopener">Ganzen Artikel lesen →</a><br>Aus Wikipedia, Artikel «${esc(d.title || title.replace(/_/g, ' '))}», Lizenz <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.de" target="_blank" rel="noopener">CC BY-SA 4.0</a></div>`
          : `<p class="wait">Keine Kurzfassung verfügbar. <a href="${esc(url)}" target="_blank" rel="noopener">Artikel öffnen →</a></p>`; })
      .catch(() => { box.innerHTML = `<p class="wait">Konnte nicht geladen werden. <a href="${esc(url)}" target="_blank" rel="noopener">Artikel öffnen →</a></p>`; });
  });
  // Ensemble-Ansicht (Baugruppe): Plan, Würdigung, Gebäude des Ensembles
  const grpCache = {};
  function openGroup(gid) {
    const gf = grpById[gid]; if (!gf) return; const g = gf.properties; openId = 'G:' + gid;
    const hero = document.getElementById('hero'); hero.style.background = '#fff'; hero.classList.add('lt');
    document.getElementById('heroIc').innerHTML = '';
    const img = document.getElementById('heroImg'); img.hidden = true; img.removeAttribute('src'); document.getElementById('heroCredit').hidden = true;
    photoSrc = ''; photos = []; app.classList.remove('photo'); hero.classList.add('plan');
    const tag = document.getElementById('heroTag'); tag.hidden = false; tag.textContent = 'Plan wird geladen …';
    showPhoto({ id: openId, name: g.name }, 'https://www.geo.lu.ch/cmi/getimage.php?guid=' + gid.toUpperCase(), 'Plan: Denkmalpflege Kanton Luzern', 'dp');
    document.getElementById('dEyebrow').textContent = 'Ensemble';
    document.getElementById('dTitle').textContent = g.name;
    document.getElementById('dSub').textContent = g.gem;
    const members = ALL.filter(f => f.properties.bagr === gid);
    document.getElementById('dChips').innerHTML = `<div class="chip"><span>Inventarisierte Gebäude</span>${members.length}</div>`;
    ['dMore', 'dInv', 'dBagr', 'dGo'].forEach(id => document.getElementById(id).hidden = true);
    document.getElementById('dInv').innerHTML = ''; loadLinks(gid, true);
    document.getElementById('dShare').hidden = false; shareTarget = { title: g.name, hash: '#g=' + gid };
    try { history.replaceState(history.state, '', '#g=' + gid); } catch (e) {}
    const w = document.getElementById('dWuerd'), ws = document.getElementById('dWsrc');
    w.className = 'wait sk'; w.textContent = 'Information wird geladen …'; ws.textContent = '';
    document.querySelector('.clabel').textContent = 'Was macht dieses Ensemble besonders?';
    const done = d => { if (openId !== 'G:' + gid) return;
      if (d && d.WUERDIGUNG) { w.className = ''; w.textContent = d.WUERDIGUNG.trim(); ws.textContent = 'Denkmalpflege Kanton Luzern'; }
      else { w.className = 'wait'; w.textContent = 'Zu diesem Ensemble gibt es noch keine Information.'; } };
    if (grpCache[gid]) done(grpCache[gid]);
    else jsonp(`${DP_URL}13/query?where=${encodeURIComponent("OBJE_ID='{" + gid.toUpperCase() + "}'")}&outFields=WUERDIGUNG&returnGeometry=false&f=json`, 8000)
      .then(d => { grpCache[gid] = d && d.features && d.features[0] ? d.features[0].attributes : {}; done(grpCache[gid]); }).catch(() => done(null));
    document.getElementById('dSrc').innerHTML = '<b>Ensemble:</b> Baugruppe im Bauinventar des Kantons Luzern. Dazu gehören auch Gebäude, die einzeln nicht inventarisiert sind (im Plan grau).<br><b>Text und Plan:</b> Denkmalpflege Kanton Luzern (Webkarte Kulturgüter, Geoportal).<br><b>Umriss:</b> Bauinventar, Baugruppen (Geodatenshop, «Open-By»).<br><b>Mehr erfahren:</b> nur bei grossen Anlagen, die im Kulturgüterschutz-Inventar des Bundes als Ganzes stehen; Links über Wikidata.';
    document.getElementById('dNearLabel').textContent = 'Gebäude in diesem Ensemble';
    const sorted = members.slice().sort((x, y) => (y.properties.bew - x.properties.bew) || ((x.properties.bj || 9999) - (y.properties.bj || 9999)));
    document.getElementById('dNear').innerHTML = sorted.slice(0, 40).map(m => card(m.properties)).join('');
    sheet.scrollTop = 0; sheet.classList.add('open'); sheet.setAttribute('aria-hidden', 'false'); pushLayer('sheet');
  }
  document.getElementById('dBagr').addEventListener('click', () => { const gid = document.getElementById('dBagr').dataset.gid; if (gid) openGroup(gid); });
  function open(id) {
    let f = byId[id]; if (!f) return;
    if (f.properties.fleet) { const q = f.properties; SHIPS.forEach(sh => { const sp = byId['KGS-' + sh.kgs].properties; sp.lon = q.lon; sp.lat = q.lat; }); id = lastShip; f = byId[id]; }
    const p = f.properties; openId = id; mark(p);
    const st = document.getElementById('dShips'); st.hidden = !p.ship;
    const hn = document.getElementById('heroName'); hn.hidden = !p.ship;
    if (p.ship) { lastShip = id; hn.textContent = p.name.replace('Dampfschiff ', '') + (p.bj ? ', ' + p.bj : ''); st.innerHTML = SHIPS.map(sh => `<button type="button" role="tab" data-id="KGS-${sh.kgs}" aria-selected="${'KGS-' + sh.kgs === id}">${esc(sh.name.replace('Dampfschiff ', ''))}</button>`).join(''); }
    const go = document.getElementById('dGo'); go.hidden = false; document.getElementById('dShare').hidden = false; stampBtn(p); shareTarget = { title: titleOf(p), hash: '#o=' + p.id };
    try { history.replaceState(history.state, '', '#o=' + p.id); } catch (e) {}
    routeTarget = p; go.removeAttribute('href');
    const c = colOf(p), hero = document.getElementById('hero'); hero.classList.remove('plan');
    document.querySelector('.clabel').textContent = 'Was macht dieses Gebäude besonders?';
    document.getElementById('dNearLabel').textContent = 'In der Nähe';
    hero.style.background = c; hero.classList.toggle('lt', LIGHT.has(c));
    document.getElementById('heroIc').innerHTML = ICON[p.kind];
    document.getElementById('dEyebrow').textContent = p.typ || p.kat || '';
    document.getElementById('dTitle').textContent = titleOf(p);
    document.getElementById('dSub').textContent = ((p.name || p.gbez) && p.adr ? p.adr + ', ' : '') + (p.plz && p.plz.includes(p.gem) ? p.plz : (p.plz ? p.plz + ', ' : '') + p.gem);
    if (p.ship) { document.getElementById('dEyebrow').textContent = 'Dampfschiffe der SGV'; document.getElementById('dTitle').textContent = 'Fünf historische Dampfschiffe'; }
    chips(p, null);
    { const img = document.getElementById('heroImg'); img.hidden = true; img.removeAttribute('src'); document.getElementById('heroCredit').hidden = true;
      photoSrc = ''; photos = []; app.classList.remove('photo'); const tag = document.getElementById('heroTag'); tag.hidden = false; tag.textContent = 'Foto wird geladen …';
      document.getElementById('dMore').hidden = true; }
    document.getElementById('dInv').innerHTML = ''; document.getElementById('dInv').hidden = true;
    if (p.wp) { loadWiki(p); } else {
      showPhoto(p, 'https://www.geo.lu.ch/cmi/getimage.php?guid=' + p.id.toUpperCase(), 'Foto: Denkmalpflege Kanton Luzern', 'dp'); // sofort laden, nicht auf die Abfrage warten
      loadDP(p); }
    loadLinks(p.id, false);
    const bg = document.getElementById('dBagr');
    if (p.bagr && BAGR[p.bagr]) { bg.hidden = false; bg.dataset.gid = p.bagr;
      bg.innerHTML = `<span class="bg-k">Gehört zum Ensemble</span><b>${esc(BAGR[p.bagr])}</b><span class="bg-go">›</span>`; } else { bg.hidden = true; bg.dataset.gid = ''; }
    if (p.wp) document.getElementById('dSrc').innerHTML = (p.ship ? `<b>Objekt:</b> Kulturgüterschutz-Inventar des Bundes (KGS-Nr. ${esc(p.kgs)}). Die Schiffe sind unterwegs. Die Karte zeigt sie an einigen Stegen, bei der Werft und auf dem See, nicht ihren aktuellen Standort.<br>`
        : `<b>Objekt:</b> Bauinventar Kanton Luzern, Einstufung «dokumentiert». Die Denkmalpflege hat dazu keine Information veröffentlicht.<br>`)
      + '<b>Text:</b> Einleitung des Wikipedia-Artikels, wörtlich (Lizenz CC BY-SA 4.0). Zuordnung von Hand geprüft.<br><b>Foto:</b> Wikimedia Commons (Urheber und Lizenz beim Foto).';
    else document.getElementById('dSrc').innerHTML = `<b>Einstufung im Bauinventar:</b> ${esc(BEW[p.bew])}${p.kdv ? ', eingetragen im Kantonalen Denkmalverzeichnis (rechtlich geschützt)' : ''}.<br>` + '<b>Text, Foto, Baujahr, Epoche:</b> Denkmalpflege Kanton Luzern (Webkarte Kulturgüter, Geoportal).<br><b>Objekte und Bewertung:</b> Bauinventar und Kantonales Denkmalverzeichnis (Geodatenshop, «Open-By»).<br><b>Mehr erfahren:</b> nur bei Bauten, die die App dem Kulturgüterschutz-Inventar des Bundes (KGS) zuordnen kann (höchstens 60 m entfernt und gleiche Adresse oder gleicher Name; einzelne Sonderfälle von Hand). Über die KGS-Nummer findet Wikidata den Wikipedia-Artikel, den HLS-Artikel und beteiligte Personen. Von Wikipedia zeigt die App die Einleitung wörtlich (CC BY-SA); KGS und HLS nur als Link.<br>Baujahre bei unsicherer Datierung gerundet (z. B. 1500 = «wohl 16. Jh.»). '
      + 'Mehr in der <a href="https://map.geo.lu.ch/kulturgueter/denkmaeler" target="_blank" rel="noopener">Karte des Kantons</a>.';
    const dd = g => (g.properties.lon - p.lon) ** 2 + ((g.properties.lat - p.lat) * 1.5) ** 2;
    const near = ALL.filter(g => g !== f && shown(g.properties) && !g.properties.fleet).sort((a, z) => dd(a) - dd(z)).slice(0, 8);
    document.getElementById('dNear').innerHTML = near.map(g => card(g.properties)).join('');
    sheet.scrollTop = 0; sheet.classList.add('open'); sheet.setAttribute('aria-hidden', 'false'); pushLayer('sheet');
  }
  document.getElementById('dShips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) open(b.dataset.id); });
  document.getElementById('dNear').addEventListener('click', e => { const c = e.target.closest('.card'); if (c) open(c.dataset.id); });
  const closeSheet = () => { sheet.classList.remove('open'); sheet.setAttribute('aria-hidden', 'true'); sheet.style.transform = ''; try { history.replaceState(history.state, '', location.pathname); } catch (e) {} };
  // Route: Auswahl der Karten-App (Web kann installierte Apps nicht erkennen; Links öffnen die App, falls installiert)
  let routeTarget = null;
  const rsheet = document.getElementById('routeAsk');
  document.getElementById('dGo').onclick = e => { e.preventDefault(); if (!routeTarget) return; const p = routeTarget, nm = encodeURIComponent(titleOf(p));
    document.getElementById('rApple').href = `https://maps.apple.com/?daddr=${p.lat},${p.lon}&q=${nm}&dirflg=w`;
    document.getElementById('rGoogle').href = `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}&travelmode=walking`;
    rsheet.hidden = false; };
  rsheet.addEventListener('click', e => { if (e.target === rsheet || e.target.closest('a') || e.target.id === 'rCancel') rsheet.hidden = true;
    if (e.target.id === 'rCopy') { const p = routeTarget; navigator.clipboard && navigator.clipboard.writeText(`${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}`).then(() => say('Koordinaten kopiert.')); rsheet.hidden = true; } });
  // Teilen: eigener Link pro Objekt bzw. Ensemble
  let shareTarget = null;
  document.getElementById('dShare').onclick = () => {
    if (!shareTarget) return; const url = location.origin + location.pathname + shareTarget.hash, text = shareTarget.title + ' – Luzerner Baukultur';
    if (navigator.share) navigator.share({ title: text, url }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => say('Link kopiert.')).catch(() => say(url));
    else say(url);
  };
  // Zurück-Geste / Zurück-Taste schliesst die oberste Ebene statt die App zu verlassen
  const pushLayer = name => { try { if (!(history.state && history.state.layer === name)) history.pushState({ layer: name }, ''); } catch (e) {} };
  const popOr = (name, fn) => { if (history.state && history.state.layer === name) history.back(); else fn(); };
  document.getElementById('close').onclick = () => popOr('sheet', closeSheet);
  window.addEventListener('popstate', () => {
    if (lb.classList.contains('open')) lbClose();
    else if (app.classList.contains('help-open')) openHelp(false);
    else if (app.classList.contains('filter-open')) openFilter(false);
    else if (sheet.classList.contains('open')) closeSheet();
    else if (theme) endTheme(true);
  });
  // Detail nach unten wischen = schliessen
  (() => { let y0 = null, dy = 0;
    sheet.addEventListener('touchstart', e => { y0 = sheet.scrollTop <= 0 ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
    sheet.addEventListener('touchmove', e => { if (y0 === null) return; dy = e.touches[0].clientY - y0; if (dy > 0 && sheet.scrollTop <= 0) { sheet.style.transition = 'none'; sheet.style.transform = `translateY(${dy}px)`; } }, { passive: true });
    sheet.addEventListener('touchend', () => { if (y0 === null) return; sheet.style.transition = ''; if (dy > 110) document.getElementById('close').click(); else sheet.style.transform = ''; y0 = null; });
  })();

  // ---------- Filter
  const openFilter = on => { app.classList.toggle('filter-open', on); document.getElementById('fsheet').setAttribute('aria-hidden', String(!on)); };
  document.getElementById('filterBtn').onclick = () => openFilter(true);
  // Suche als Lupe: klappt nach rechts auf
  const topbar = document.getElementById('topbar');
  function setSearch(on, focus) {
    topbar.classList.toggle('open', on);
    ['q', 'filterBtn'].forEach(id => document.getElementById(id).tabIndex = on ? 0 : -1);
    if (on && focus) setTimeout(() => document.getElementById('q').focus(), 250);
    if (!on) { const qq = document.getElementById('q'); qq.blur(); document.getElementById('hits').hidden = true; }
  }
  document.getElementById('searchBtn').onclick = () => {
    const qq = document.getElementById('q');
    if (!topbar.classList.contains('open')) setSearch(true, true);
    else if (!qq.value) setSearch(false); else qq.focus();
  };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && topbar.classList.contains('open') && !document.getElementById('lightbox').classList.contains('open')) setSearch(false); });
  document.getElementById('fdone').onclick = () => openFilter(false);
  const openHelp = on => { app.classList.toggle('help-open', on); document.getElementById('hsheet').setAttribute('aria-hidden', String(!on)); if (on) document.getElementById('hsheet').scrollTop = 0; };
  document.getElementById('helpBtn').onclick = () => { openHelp(true); pushLayer('help'); };
  document.getElementById('hdone').onclick = () => popOr('help', () => openHelp(false));
  document.getElementById('scrim').onclick = () => { openFilter(false); openHelp(false); };

  // ---------- Einführung (Coach-Marks). Im Prototyp nur über «?»; in der definitiven App beim ersten Start (TOUR_AUTO).
  const TOUR_AUTO = false, TOUR_KEY = 'seenTour';
  const tour = document.getElementById('tour'), hole = document.getElementById('tourHole'), tcard = document.getElementById('tourCard');
  const rectOf = sel => { const el = document.querySelector(sel); if (!el || el.offsetParent === null) return null; return el.getBoundingClientRect(); };
  const onMap = (lon, lat, r, dy = 0) => { const m = document.getElementById('map').getBoundingClientRect(), pt = map.project([lon, lat]);
    const x = m.left + pt.x, y = m.top + pt.y + dy; return (x > 30 && x < innerWidth - 30 && y > 110 && y < innerHeight - 330) ? { left: x - r, top: y - r, width: 2 * r, height: 2 * r, round: 1 } : null; };
  const nearestPin = () => {
    const cx = innerWidth / 2, cy = innerHeight * 0.4, dd = r => ((r.left + r.width / 2) - cx) ** 2 + ((r.top + r.height / 2) - cy) ** 2;
    const pp = [...document.querySelectorAll('.ppin')].map(el => el.getBoundingClientRect()).filter(r => r.top > 110 && r.bottom < innerHeight - 330);
    if (pp.length) { const r = pp.sort((x, y) => dd(x) - dd(y))[0]; return { left: r.left - 4, top: r.top - 4, width: r.width + 8, height: r.height + 8, round: 1 }; }
    let fs = []; try { fs = map.queryRenderedFeatures({ layers: ['pins'] }); } catch (e) {}
    const rs = fs.map(f => onMap(f.geometry.coordinates[0], f.geometry.coordinates[1], 26, -21)).filter(Boolean);
    return rs.sort((x, y) => dd(x) - dd(y))[0] || null; };
  const nearestGroup = () => { const c = map.getCenter(); let best = null, bd = 1e9;
    GRP.forEach(f => { const g = f.properties, d = (g.lon - c.lng) ** 2 + (g.lat - c.lat) ** 2; if (d < bd) { bd = d; best = g; } });
    return best && map.getZoom() >= 14.5 && onMap(best.lon, best.lat, 54); };
  const STEPS = [
    { t: 'Willkommen', p: 'Die Karte zeigt Häuser, Höfe, Brücken und mehr aus dem Bauinventar des Kantons Luzern. Jeder Pin ist ein Bau, die Farbe zeigt das Baujahr: je dunkler, desto älter.', at: () => rectOf('#legend') },
    { t: 'Antippen', p: 'Tippe auf einen Pin: Du siehst Foto, Information und Baujahr. Ganz nah zeigen die Pins gleich das Foto.', at: nearestPin },
    { t: 'Ensembles', p: 'Orange Flächen sind Ensembles: Häuser, die zusammen ein Ganzes bilden, etwa eine Siedlung oder ein Blockrand. Tippe in die Fläche, um mehr zu erfahren.', at: nearestGroup },
    { t: 'In der Nähe', p: 'Hier stehen die nächsten Objekte, mit Distanz und Richtung. Mit dem Pfeil-Knopf zeigt die App, wo du bist.', at: () => rectOf('#results'), pre: () => setResults(true) },
    { t: 'Zeitreise', p: 'Dreh am Rad und sieh, was zum Beispiel 1900 schon stand, auf Wunsch mit der alten Karte dazu.', at: () => rectOf('#wheel') },
    { t: 'Themen', p: 'Unter «Themen» findest du Sammlungen wie Bootshäuser, Bienenhäuser oder Mühlen. Tippe auf ein Thema und geh mit «Nächstes» von Objekt zu Objekt.', at: () => rectOf('#tabTours') },
    { t: 'Entdeckt', p: 'Warst du vor Ort? Tippe im Objekt auf «Abstempeln». Unter «Entdeckt» sammelst du so Erfolge, etwa für deine erste Mühle. Alles bleibt auf deinem Gerät.', at: () => rectOf('#tabAch') },
    { t: 'Suchen', p: 'Mit der Lupe findest du Gebäude, Ensembles und Orte.', at: () => rectOf('#searchBtn') },
    { t: 'Hilfe und Quellen', p: 'Unter ? findest du, woher die Inhalte stammen, und diese Einführung.', at: () => rectOf('#helpBtn') },
    { t: 'Viel Spass beim Entdecken!', p: 'Schau dich um: Was steht denn da?', at: () => null, last: true }
  ];
  let ti = 0;
  function tourShow() {
    const s = STEPS[ti]; if (s.pre) s.pre();
    setTimeout(() => {
      let r = s.at(); const pad = r && r.round ? 0 : 6;
      if (r) { Object.assign(hole.style, { display: 'block', left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + 2 * pad + 'px', height: r.height + 2 * pad + 'px', borderRadius: r.round ? '50%' : '16px' }); hole.classList.remove('none'); }
      else { Object.assign(hole.style, { left: '50%', top: '45%', width: '0px', height: '0px' }); hole.classList.add('none'); }
      document.getElementById('tourT').textContent = s.t; document.getElementById('tourP').textContent = s.p;
      document.getElementById('tourDots').innerHTML = STEPS.map((_, i) => `<i class="${i === ti ? 'on' : ''}"></i>`).join('');
      document.getElementById('tourNext').textContent = s.last ? 'Los geht’s' : 'Weiter';
      document.getElementById('tourSkip').hidden = !!s.last;
      // Karte oben oder unten, je nachdem wo die Stelle liegt
      const below = r ? (r.top + r.height / 2) < innerHeight * 0.45 : false;
      tcard.style.top = r ? (below ? Math.min(innerHeight - 260, r.top + r.height + 18) + 'px' : '') : '32%';
      tcard.style.bottom = r && !below ? Math.max(16, innerHeight - r.top + 18) + 'px' : '';
    }, s.pre ? 350 : 0);
  }
  // Vor dem Start alles einblenden, was die Einführung zeigt (auch aus der Vollbild-Kartenansicht); danach den vorherigen Zustand wiederherstellen
  let tourPrev = null;
  function tourStart() {
    tourPrev = { clean: app.classList.contains('clean'), tours: app.classList.contains('tab-tours'), list: app.classList.contains('sheet-open') };
    app.classList.remove('clean'); if (theme) endTheme(false); if (tourPrev.tours) document.getElementById('tabMap').click();
    document.getElementById('close').click(); hits.hidden = true; setResults(true);
    ti = 0; tour.hidden = false; setTimeout(tourShow, 420);
  }
  function tourEnd() {
    tour.hidden = true; try { localStorage.setItem(TOUR_KEY, '1'); } catch (e) {}
    if (tourPrev) { setResults(tourPrev.list); if (tourPrev.clean) app.classList.add('clean'); tourPrev = null; }
  }
  document.getElementById('tourNext').onclick = () => { if (STEPS[ti].last) tourEnd(); else { ti++; tourShow(); } };
  document.getElementById('tourSkip').onclick = tourEnd;
  document.getElementById('tourBtn').onclick = () => { openHelp(false); setTimeout(tourStart, 350); };
  window.addEventListener('resize', () => { if (!tour.hidden) tourShow(); });
  if (TOUR_AUTO) { try { if (!localStorage.getItem(TOUR_KEY)) document.getElementById('startBtn').addEventListener('click', () => setTimeout(tourStart, 2600)); } catch (e) {} }
  document.getElementById('fsheet').addEventListener('click', e => {
    const b = e.target.closest('.seg button'); if (!b) return;
    const seg = b.parentElement, k = seg.dataset.k, v = b.dataset.v;
    seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    if (k === 'bew') fBew = v; else if (k === 'kdv') fKdv = v; else { mode = v; legend(); }
    applyFilter();
  });

  // ---------- Tabs
  // ---------- Themen (Test): Sammlungen nach Baugattung aus dem Bauinventar. Keine eigenen Texte: nur Fakten aus den Daten, Einführung folgt von der Denkmalpflege.
  const THEMES = [
    { id: 'boot', title: 'Bootshäuser', match: p => /bootshaus/i.test(p.typ || ''),
      lead: 'Seit dem 17. Jahrhundert entdeckten Patriziat und Bürgertum das Seeufer als Erholungslandschaft, etwa auf der Horwer Halbinsel und um das Meggenhorn. Zu den Landsitzen und Villen gehörte oft ein Bootshaus. Aus dem einfachen Schutzbau wurde ein repräsentativer Bau, teils mit Wohnräumen, Hafenmauern und reicher Detaillierung, wie bei Schloss Meggenhorn oder der Villa Kreuzfluh. Um 1900 kamen private Badehäuschen dazu; 1933 entstand an der Luzerner Seebucht ein Boots- und Badehaus im Stil des Neuen Bauens.',
      src: 'Verdichtet aus: Mathias Steinmann, «Bootshäuser», Berichte! 2020/13, Denkmalpflege Kanton Luzern.' },
    { id: 'biene', title: 'Bienenhäuser', match: p => /bienenhaus/i.test(p.typ || ''),
      lead: 'Bienenhäuser sind kleine Nebenbauten auf Bauernhöfen, die meisten aus dem frühen 20. Jahrhundert. Viele zeigen sorgfältig gearbeitete Holzdetails im Schweizer Holzstil, manche kontrastreiche Farben und reichen Dekor. Sie sind Vertreter einer selten werdenden Baugattung. Das auffälligste, die «Villa Stichmeinnicht» in Römerswil von 1930, bringt den Stolz des Imkers und die Wertschätzung für die Bienen baulich zum Ausdruck.',
      src: 'Verdichtet aus den Informationen der Denkmalpflege Kanton Luzern zu den einzelnen Bienenhäusern.' },
    { id: 'muehle', title: 'Mühlen', match: p => /^mühle$/i.test(p.typ || ''),
      lead: 'Mühlen sind Zeugen des Müllerhandwerks und der Getreideverarbeitung, oft an einem Bach gelegen, dessen Wasserkraft sie antrieb. Viele prägen als stattliche Bauten den Dorfkern; einige reichen ins 16. und 17. Jahrhundert zurück und gehören zu den ältesten gemauerten Bauten ihrer Gemeinde. Die Mühle in Reiden war früher die bedeutendste Landmühle im Staat Luzern; das Mühlenensemble in Emmen ist der vollständigst erhaltene Mühlenbetrieb aus der Zeit vor dem Zweiten Weltkrieg im Kanton.',
      src: 'Verdichtet aus den Informationen der Denkmalpflege Kanton Luzern zu den einzelnen Mühlen.' }
  ];
  const tbar = document.getElementById('themeBar'), trow = document.getElementById('themeRow');
  let tOrder = [], tPos = 0, tScrollT = 0, tSilent = false;
  // Reihenfolge: von Nachbar zu Nachbar, beginnend beim nächsten Objekt (mit Standort) bzw. im Norden
  function chain(ps) {
    const rest = ps.slice(); if (!rest.length) return [];
    let si = 0;
    if (me) { let bd = 1e12; rest.forEach((p, i) => { const d = distM(me.lon, me.lat, p.lon, p.lat); if (d < bd) { bd = d; si = i; } }); }
    else rest.forEach((p, i) => { if (p.lat > rest[si].lat) si = i; });
    const out = [rest.splice(si, 1)[0]];
    while (rest.length) { const l = out[out.length - 1]; let bi = 0, bd = 1e12; rest.forEach((p, i) => { const d = distM(l.lon, l.lat, p.lon, p.lat); if (d < bd) { bd = d; bi = i; } }); out.push(rest.splice(bi, 1)[0]); }
    return out;
  }
  function renderThemes() {
    document.getElementById('themeList').innerHTML = THEMES.map(t => {
      const ps = ALL.map(f => f.properties).filter(t.match), gem = {};
      ps.forEach(p => gem[p.gem] = (gem[p.gem] || 0) + 1);
      const top = Object.entries(gem).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([g, n]) => `${g} (${n})`).join(', ');
      const th = ps.slice(0, 3).map(p => `<span style="--c:${colOf(p)}"><img alt="" loading="lazy" onload="this.classList.add('ok')" src="https://www.geo.lu.ch/cmi/getimage.php?guid=${esc(p.id.toUpperCase())}" onerror="this.remove()"></span>`).join('');
      return `<button type="button" class="theme" data-t="${t.id}"><div class="th-ph">${th}</div><div class="th-tx"><h3>${esc(t.title)}</h3><p class="th-lead">${esc(t.lead)}</p><p class="th-n">${ps.length} Objekte, am meisten in ${esc(top)}</p><small>${esc(t.src)}</small></div></button>`;
    }).join('');
  }
  const tCard = (p, i) => `<button type="button" class="tcard" data-i="${i}"><span class="tc-ph" style="--c:${colOf(p)}"><img alt="" loading="lazy" onload="this.classList.add('ok')" src="https://www.geo.lu.ch/cmi/getimage.php?guid=${esc(p.id.toUpperCase())}" onerror="this.remove()"></span><span class="tc-tx"><small>${i + 1} von ${tOrder.length}</small><b>${esc(titleOf(p))}</b><span>${esc([p.gem, yearTxt(p)].filter(Boolean).join(' · '))}</span></span></button>`;
  // Ebene 1: Übersicht – Karte nur mit dem Thema, unten Kartenreihe zum Wischen
  function startTheme(id) {
    theme = THEMES.find(t => t.id === id); if (!theme) return;
    applyFilter();
    tOrder = chain(ALL.map(f => f.properties).filter(p => theme.match(p) && passes(p) && existed(p))); tPos = 0;
    document.getElementById('thTitle').textContent = theme.title; document.getElementById('thCount').textContent = tOrder.length + ' Objekte';
    trow.innerHTML = tOrder.map(tCard).join(''); trow.scrollLeft = 0;
    tbar.hidden = false; app.classList.add('theme-on'); map.resize(); pushLayer('theme');
    const xs = tOrder.map(p => p.lon), ys = tOrder.map(p => p.lat);
    map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: { top: 120, bottom: 230, left: 40, right: 40 }, duration: 1000, maxZoom: 15 });
    if (tOrder[0]) mark(tOrder[0]);
  }
  // zu Objekt i wechseln: Karte fliegt mit, Pin markiert; im Detail wechselt nur der Inhalt
  function goTheme(i, fromRow) {
    if (!tOrder.length) return; tPos = (i + tOrder.length) % tOrder.length; const p = tOrder[tPos];
    mark(p);
    map.flyTo({ center: [p.lon, p.lat], zoom: Math.max(map.getZoom(), 16), duration: 900, essential: true,
      padding: sheet.classList.contains('open') ? { top: 0, bottom: 0, left: 0, right: 0 } : { top: 80, bottom: 200, left: 0, right: 0 } });
    if (!fromRow) { const c = trow.children[tPos]; if (c) { tSilent = true; trow.scrollTo({ left: c.offsetLeft - 16, behavior: 'smooth' }); setTimeout(() => tSilent = false, 600); } }
    if (sheet.classList.contains('open')) { open(p.id); sheet.scrollTop = 0; }
    navUpdate();
  }
  function navUpdate() { document.getElementById('thPos').textContent = `${tPos + 1} von ${tOrder.length}`; if (tOrder.length > 1 && tPos === tOrder.length - 1) achFlag('theme'); }
  trow.addEventListener('scroll', () => { if (tSilent) return; clearTimeout(tScrollT); tScrollT = setTimeout(() => {
    const w = trow.children[0] ? trow.children[0].offsetWidth + 10 : 1; const i = Math.round(trow.scrollLeft / w);
    if (i !== tPos) goTheme(i, true); }, 140); });
  trow.addEventListener('click', e => { const c = e.target.closest('.tcard'); if (!c) return; const i = +c.dataset.i;
    if (i !== tPos) goTheme(i); open(tOrder[i].id); });
  function endTheme(toList) {
    theme = null; tbar.hidden = true; app.classList.remove('theme-on'); document.getElementById('close').click(); applyFilter();
    if (toList) { renderThemes(); app.classList.add('tab-tours'); tabs('tabTours'); }
  }
  document.getElementById('themeList').addEventListener('click', e => { const b = e.target.closest('.theme'); if (b) startTheme(b.dataset.t); });
  document.getElementById('thBack').onclick = () => popOr('theme', () => endTheme(true));
  document.getElementById('thPrev').onclick = () => goTheme(tPos - 1);
  document.getElementById('thNext').onclick = () => goTheme(tPos + 1);
  document.getElementById('tabMap').onclick = () => { app.classList.remove('tab-ach'); if (theme) endTheme(false); else if (app.classList.contains('theme-on')) app.classList.remove('theme-on'); app.classList.remove('tab-tours'); tabs('tabMap'); list(); };
  document.getElementById('tabTours').onclick = () => { app.classList.remove('tab-ach'); if (theme) { endTheme(true); return; } renderThemes(); app.classList.add('tab-tours'); tabs('tabTours'); };
  const tabs = id => document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.id === id));

  // ---------- Easter Egg: «Pilatusdrache» in der Suche → Drache fliegt vom Pilatus davon (Sage vom Drachen am Pilatus)
  const DRAGON_SVG = `<svg viewBox="0 0 160 110" width="160" height="110" aria-hidden="true">
    <g class="dw dw-back"><path d="M78 46 C70 20 52 8 30 6 C42 16 46 24 44 32 C36 26 28 26 20 30 C32 34 38 40 40 48 Z" fill="#1E5E3E"/></g>
    <path d="M30 62 C18 66 10 76 4 90 C14 84 20 80 26 80 C22 86 22 92 24 98 C30 86 36 76 46 70 Z" fill="#2E7D4F"/>
    <path d="M40 66 C46 52 66 44 90 46 C108 47 120 52 128 46 C132 43 136 40 142 41 C150 42 156 48 154 54 C152 60 146 60 140 58 C132 56 126 62 116 66 C100 74 76 80 58 78 C48 77 40 74 40 66 Z" fill="#2E7D4F"/>
    <path d="M60 70 C76 72 96 68 112 62" stroke="#F2B544" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M142 41 L146 32 L149 42 Z M134 43 L136 34 L141 42 Z" fill="#1E5E3E"/>
    <circle cx="147" cy="47" r="2.4" fill="#111"/>
    <path d="M70 76 L66 90 M98 72 L96 86" stroke="#1E5E3E" stroke-width="5" stroke-linecap="round"/>
    <g class="dw dw-front"><path d="M92 48 C92 18 110 2 136 0 C124 12 120 20 124 28 C130 22 140 22 150 26 C138 30 130 36 126 46 Z" fill="#3FA066"/></g>
  </svg>`;
  let eggBusy = false;
  function pilatusDrache() {
    if (eggBusy) return; eggBusy = true;
    const PIL = [8.2532, 46.9786]; // Pilatus Kulm
    if (document.getElementById('sheet').classList.contains('open')) document.getElementById('close').click();
    document.getElementById('tabMap').click();
    const go = () => {
      let x = innerWidth * 0.45, y = innerHeight * 0.55;
      try { const pt = map.project(PIL); if (pt.x > 0 && pt.x < innerWidth && pt.y > 0 && pt.y < innerHeight) { x = pt.x; y = pt.y; } } catch (e) {}
      const puff = document.createElement('div'); puff.className = 'egg-puff'; puff.style.left = x + 'px'; puff.style.top = y + 'px'; app.appendChild(puff);
      const d = document.createElement('div'); d.className = 'egg-dragon'; d.innerHTML = DRAGON_SVG; d.style.left = (x - 40) + 'px'; d.style.top = (y - 70) + 'px'; app.appendChild(d);
      const dx = innerWidth - x + 220, dy = -(y + 260);
      const anim = d.animate([
        { transform: 'translate(0,0) scale(.35) rotate(0deg)', opacity: 0 },
        { transform: 'translate(10px,-20px) scale(.6) rotate(-6deg)', opacity: 1, offset: .15 },
        { transform: `translate(${dx * .35}px,${dy * .25}px) scale(1) rotate(-10deg)`, offset: .45 },
        { transform: `translate(${dx * .65}px,${dy * .45}px) scale(1.25) rotate(4deg)`, offset: .7 },
        { transform: `translate(${dx}px,${dy}px) scale(1.6) rotate(-14deg)`, opacity: 1 }
      ], { duration: 4200, easing: 'ease-in' });
      anim.onfinish = () => { d.remove(); puff.remove(); eggBusy = false; };
      setTimeout(() => say('Der Pilatusdrache ist ausgeflogen. Laut Sage hausten am Pilatus Drachen.'), 900);
    };
    try { map.flyTo({ center: [8.27, 46.995], zoom: 11.2, duration: 1600 }); map.once('moveend', () => setTimeout(go, 150)); setTimeout(() => { if (!document.querySelector('.egg-dragon') && eggBusy) go(); }, 2400); }
    catch (e) { go(); }
  }
  // ---------- Meine Entdeckungen: abstempeln vor Ort, Erfolge (Ueli 29.12.; alles nur im Gerät)
  const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const lsPut = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const STAMP_M = 80;
  let disc = lsGet('disc-v1') || {}, achGot = lsGet('ach-v1') || {}, aflags = lsGet('achFlags-v1') || { read: [] }, gameOff = !!lsGet('gameOff-v1'), kgsObjs = {};
  if (!Array.isArray(aflags.read)) aflags.read = [];
  kgsMap().then(m => { kgsObjs = m.objs; }).catch(() => {});
  const discP = () => Object.keys(disc).map(id => byId[id] && byId[id].properties).filter(Boolean);
  const allP = () => ALL.map(f => f.properties);
  const tyM = rx => p => rx.test(p.typ || '');
  const cent = p => p.bj ? Math.floor((p.bj - 1) / 100) + 1 : 0;
  const oldest = () => allP().filter(p => p.bj).sort((x, y) => x.bj - y.bj)[0];
  // m: welche Objekte zählen · n: wie viele nötig · x: eigene Zählung [erreicht, nötig] · txt: Text beim Freischalten
  const ACH = [
    { g: 'Einstieg', t: 'Erste Entdeckung', c: '1 Objekt abgestempelt', m: () => true, n: 1, txt: 'Der Anfang ist gemacht. Schau dich um, es steht noch mehr da.' },
    { g: 'Einstieg', t: 'Spaziergänger:in', c: '10 Objekte', m: () => true, n: 10, txt: 'Zehn Bauten, zehn Geschichten.' },
    { g: 'Einstieg', t: 'Kenner:in', c: '50 Objekte', m: () => true, n: 50, txt: 'Du siehst jetzt Dinge, an denen andere vorbeigehen.' },
    { g: 'Einstieg', t: 'Baukultur-Profi', c: '200 Objekte', m: () => true, n: 200, txt: 'Respekt. Der Kanton ist dein Museum.' },
    { g: 'Baugattungen', t: 'Müllergesell:in', nx: 'Nächste Mühle zeigen', c: '1 Mühle', m: tyM(/^Mühle/), n: 1, txt: tot => `Deine erste Mühle. Im Kanton gibt es noch ${tot - 1} weitere.` },
    { g: 'Baugattungen', t: 'Müllermeister:in', nx: 'Nächste Mühle zeigen', c: '10 Mühlen', m: tyM(/^Mühle/), n: 10, txt: 'Zehn Mühlen. Jetzt hörst du das Wasser rauschen.' },
    { g: 'Baugattungen', t: 'Kirchenmaus', nx: 'Nächste Kapelle zeigen', c: '10 Kapellen', m: tyM(/^Kapelle/), n: 10, txt: 'Zehn Kapellen, und keine gleicht der anderen.' },
    { g: 'Baugattungen', t: 'Brückenbauer:in', nx: 'Nächste Brücke zeigen', c: '5 Brücken', m: tyM(/Brücke/), n: 5, txt: 'Fünf Brücken überquert, oder wenigstens angeschaut.' },
    { g: 'Baugattungen', t: 'Brunnenwander:in', nx: 'Nächsten Brunnen zeigen', c: '10 Brunnen', m: tyM(/Brunnen/), n: 10, txt: 'Zehn Brunnen. Durst?' },
    { g: 'Baugattungen', t: 'Speicher voll', nx: 'Nächsten Speicher zeigen', c: '10 Speicher', m: tyM(/speicher/i), n: 10, txt: 'Zehn Speicher. Der Vorrat ist gesichert.' },
    { g: 'Baugattungen', t: 'Bootshaus-Kapitän:in', nx: 'Nächstes Bootshaus zeigen', c: '5 Bootshäuser', m: tyM(/Bootshaus/), n: 5, txt: 'Fünf Bootshäuser. Fehlt nur noch das Boot.' },
    { g: 'Baugattungen', t: 'Bienenfleissig', nx: 'Nächstes Bienenhaus zeigen', c: '3 Bienenhäuser', m: tyM(/Bienenhaus/), n: 3, txt: 'Drei Bienenhäuser. Summ.' },
    { g: 'Baugattungen', t: 'Käsekenner:in', nx: 'Nächste Käserei zeigen', c: '3 Käsereien', m: tyM(/^Käserei/), n: 3, txt: 'Drei Käsereien. Der Rest ist Geschmackssache.' },
    { g: 'Baugattungen', t: 'Frisch aus dem Ofen', nx: 'Nächstes Ofenhaus zeigen', c: '3 Ofenhäuser', m: tyM(/Ofenhaus/), n: 3, txt: 'Drei Ofenhäuser. Riecht es nach Brot?' },
    { g: 'Baugattungen', t: 'Unter Strom', nx: 'Nächstes Trafohäuschen zeigen', c: '3 Transformatorenhäuser', m: tyM(/Transformator/), n: 3, txt: 'Drei Trafohäuschen. Klein, aber mit Spannung.' },
    { g: 'Baugattungen', t: 'Schulreise', nx: 'Nächstes Schulhaus zeigen', c: '5 Schulhäuser', m: tyM(/Schulhaus/), n: 5, txt: 'Fünf Schulhäuser. Nachsitzen musst du nicht.' },
    { g: 'Baugattungen', t: 'Grand Hotel', nx: 'Nächstes Hotel zeigen', c: '3 Hotels', m: tyM(/^Hotel/), n: 3, txt: 'Drei Hotels. Zimmer mit Aussicht?' },
    { g: 'Baugattungen', t: 'Schlossherr:in', nx: 'Nächstes Schloss zeigen', c: '3 Schlösser', m: tyM(/^Schloss$/), n: 3, txt: 'Drei Schlösser. Der Hofstaat wartet.' },
    { g: 'Baugattungen', t: 'Burgherr:in', nx: 'Nächste Burg zeigen', c: '2 Burgen oder Ruinen', m: tyM(/^(Burg|Ruine)$/), n: 2, txt: 'Zwei Burgen erobert, ganz friedlich.' },
    { g: 'Baugattungen', t: 'Grenzgänger:in', nx: 'Nächsten Grenzstein zeigen', c: '5 Grenzsteine', m: tyM(/^Grenzstein/), n: 5, txt: 'Fünf Grenzsteine. Du weisst jetzt, wo es aufhört.' },
    { g: 'Baugattungen', t: 'Am Wegrand', nx: 'Nächstes Wegkreuz zeigen', c: '10 Wegkreuze oder Bildstöcke', m: tyM(/Wegkreuz|Bildstock/), n: 10, txt: 'Zehn kleine Zeichen am Weg, die man leicht übersieht.' },
    { g: 'Baugattungen', t: 'Leinen los', nx: 'Dampfschiff zeigen', c: '1 Dampfschiff (geht ohne Standort, die Schiffe sind unterwegs)', m: p => !!p.ship, n: 1, txt: 'Dein erstes Dampfschiff. Vier weitere sind auf dem See unterwegs.' },
    { g: 'Baugattungen', t: 'Kapitänspatent', nx: 'Nächstes Dampfschiff zeigen', c: 'alle 5 Dampfschiffe (ohne Standort)', m: p => !!p.ship, n: 5, txt: 'Die ganze Flotte. Alle an Deck!' },
    { g: 'Zeit', t: 'Zeitreisende', c: 'Bauten aus 5 Jahrhunderten', x: () => [new Set(discP().map(cent).filter(Boolean)).size, 5], txt: 'Fünf Jahrhunderte, ohne Zeitmaschine.' },
    { g: 'Zeit', t: 'Mittelalter', nx: 'Nächsten Bau vor 1500 zeigen', c: '1 Bau von vor 1500', m: p => p.bj && p.bj < 1500, n: 1, txt: 'Älter als die Entdeckung Amerikas.' },
    { g: 'Zeit', t: 'Barock', nx: 'Nächsten Bau aus dem 18. Jh. zeigen', c: '5 Bauten aus dem 18. Jahrhundert', m: p => p.bj >= 1700 && p.bj <= 1799, n: 5, txt: 'Fünf Bauten aus dem 18. Jahrhundert.' },
    { g: 'Zeit', t: 'Gründerzeit', nx: 'Nächsten Gründerzeitbau zeigen', c: '10 Bauten von 1850 bis 1914', m: p => p.bj >= 1850 && p.bj <= 1914, n: 10, txt: 'Zehn Bauten aus der Zeit von Eisenbahn und Hotels.' },
    { g: 'Zeit', t: 'Zwischen den Kriegen', nx: 'Nächsten Bau 1919–1939 zeigen', c: '10 Bauten von 1919 bis 1939', m: p => p.bj >= 1919 && p.bj <= 1939, n: 10, txt: 'Zehn Bauten aus der Zwischenkriegszeit.' },
    { g: 'Zeit', t: 'Nachkriegsmoderne', nx: 'Nächsten Bau ab 1950 zeigen', c: '10 Bauten ab 1950', m: p => p.bj >= 1950, n: 10, txt: 'Zehn jüngere Bauten. Auch sie gehören zur Baukultur.' },
    { g: 'Zeit', t: 'Ganz alt', nx: 'Ältesten Bau zeigen', c: () => { const o = oldest(); return o ? `der älteste datierte Bau: ${titleOf(o)}, ${o.gem} (${o.bj})` : 'der älteste datierte Bau'; },
      x: () => { const o = oldest(); return [o && disc[o.id] ? 1 : 0, 1]; }, near: () => oldest(), txt: 'Laut Bauinventar der älteste datierte Bau im Kanton.' },
    { g: 'Orte', t: 'Unterwegs', c: 'Bauten in 10 Gemeinden', x: () => [new Set(discP().map(p => p.gem)).size, 10], txt: 'Zehn Gemeinden. Der Kanton wird grösser.' },
    { g: 'Orte', t: 'Kantonskenner:in', c: 'Bauten in 30 Gemeinden', x: () => [new Set(discP().map(p => p.gem)).size, 30], txt: 'Dreissig Gemeinden. Kaum jemand kennt den Kanton so gut.' },
    { g: 'Orte', t: 'Ensemble komplett', c: 'alle inventarisierten Bauten eines Ensembles', x: () => {
        const by = {}; allP().forEach(p => { if (p.bagr) { const b = by[p.bagr] = by[p.bagr] || [0, 0]; b[1]++; if (disc[p.id]) b[0]++; } });
        const best = Object.values(by).filter(b => b[0]).sort((u, v) => (v[0] / v[1]) - (u[0] / u[1]))[0]; return best ? best : [0, 1]; },
      txt: 'Ein Ensemble ganz entdeckt: Erst zusammen ergeben sie das Bild.' },
    { g: 'Besonderes', t: 'Nationale Bedeutung', nx: 'Nächsten zeigen (nationale Bedeutung)', c: '5 Bauten von nationaler Bedeutung (Bundesinventar)', m: p => !!kgsObjs[p.id], n: 5, txt: 'Fünf Kulturgüter, die der Bund zu den wichtigsten zählt.' },
    { g: 'Besonderes', t: 'Unter Schutz', nx: 'Nächsten geschützten Bau zeigen', c: '10 Bauten im Kantonalen Denkmalverzeichnis', m: p => !!p.kdv, n: 10, txt: 'Zehn Bauten, die rechtlich geschützt sind.' },
    { g: 'Verstehen', t: 'Leseratte', c: '20 Informationen bis zum Ende gelesen', x: () => [aflags.read.length, 20], txt: 'Zwanzig Mal bis zum letzten Satz.' },
    { g: 'Verstehen', t: 'Zeitreise vor Ort', c: 'nach dem Abstempeln die Zeitreise (historische Karte) genutzt', x: () => [aflags.time ? 1 : 0, 1], txt: 'Du hast gesehen, wie es hier früher aussah.' },
    { g: 'Verstehen', t: 'Themenwander:in', c: 'ein Thema bis zum letzten Objekt durchgegangen', x: () => [aflags.theme ? 1 : 0, 1], txt: 'Ein ganzes Thema, von Anfang bis Ende.' },
    { g: 'Augenzwinkern', t: 'Frühaufsteher:in', c: 'ein Bau vor 7 Uhr abgestempelt', x: () => [aflags.early ? 1 : 0, 1], txt: 'Vor 7 Uhr unterwegs. Das Licht ist jetzt am schönsten.' }
  ];
  ACH.forEach((a, i) => { a.id = 'a' + i + '_' + a.t.replace(/[^a-z]/gi, '').slice(0, 12); });
  const prog = a => a.x ? a.x() : [Math.min(discP().filter(a.m).length, a.n), a.n];
  const totalOf = a => a.m ? allP().filter(a.m).length : null;
  const txtOf = a => typeof a.txt === 'function' ? a.txt(totalOf(a)) : a.txt;
  const condOf = a => typeof a.c === 'function' ? a.c() : a.c;
  function achCheck() {
    if (gameOff) return; const neu = [];
    ACH.forEach(a => { if (achGot[a.id]) return; const [h, n] = prog(a); if (h >= n) { achGot[a.id] = Date.now(); neu.push(a.t); } });
    if (neu.length) { lsPut('ach-v1', achGot); say((neu.length > 1 ? 'Neue Erfolge: ' : 'Neuer Erfolg: ') + neu.join(', ') + ' · unter «Entdeckt»'); }
    if (app.classList.contains('tab-ach')) renderAch();
  }
  function achFlag(k) { if (aflags[k]) return; aflags[k] = 1; lsPut('achFlags-v1', aflags); achCheck(); }
  function achYear() { const last = Math.max(0, ...Object.values(disc)); if (last && Date.now() - last < 30 * 60000) achFlag('time'); }
  // Knopf im Objekt
  const sb = document.getElementById('dStamp');
  function stampBtn(p) {
    sb.hidden = gameOff; if (gameOff) return; sb.dataset.id = p.id; sb.className = 'go share stamp';
    if (disc[p.id]) { sb.classList.add('done'); sb.textContent = '✓ Entdeckt'; sb.title = 'Abgestempelt am ' + new Date(disc[p.id]).toLocaleDateString('de-CH'); return; }
    const near = p.ship || (me && distM(me.lon, me.lat, p.lon, p.lat) <= STAMP_M); // Schiffe: ohne Standort, sie sind unterwegs (Ueli 30.12.)
    sb.textContent = 'Abstempeln'; if (!near) sb.classList.add('far');
  }
  sb.onclick = () => {
    const f = byId[sb.dataset.id]; if (!f || gameOff) return; const p = f.properties;
    if (disc[p.id]) { say('Schon abgestempelt. Unter «Entdeckt» siehst du alle deine Entdeckungen.'); return; }
    if (!p.ship && !me) { say('Abstempeln geht nur vor Ort. Ich suche deinen Standort …'); stampWait = p.id; locate(false); return; }
    const d = p.ship ? 0 : distM(me.lon, me.lat, p.lon, p.lat);
    if (d > STAMP_M) { say(`Abstempeln geht nur vor Ort: Du bist ${d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1).replace('.', ',') + ' km'} entfernt.`); stampBtn(p); return; }
    disc[p.id] = Date.now(); lsPut('disc-v1', disc); stampBtn(p);
    if (new Date().getHours() < 7) { aflags.early = 1; lsPut('achFlags-v1', aflags); }
    if (year) achFlag('time');
    achCheck();
  };
  // «Leseratte»: Information sichtbar bis zum Ende, mindestens 8 Sekunden nach dem Öffnen
  let openedAt = 0;
  const readCheck = () => { if (gameOff || !openId || Date.now() - openedAt < 8000 || aflags.read.includes(openId)) return;
    const w = document.getElementById('dWuerd'); if (!w || /wait/.test(w.className) || !w.textContent) return;
    const r = w.getBoundingClientRect(); if (r.bottom > 0 && r.bottom <= window.innerHeight) { aflags.read.push(openId); lsPut('achFlags-v1', aflags); achCheck(); } };
  new MutationObserver(() => { if (sheet.classList.contains('open')) { openedAt = Date.now(); setTimeout(readCheck, 8200); } }).observe(document.getElementById('dTitle'), { childList: true, characterData: true, subtree: true });
  sheet.addEventListener('scroll', readCheck, { passive: true });
  // Ansicht «Entdeckt»
  function renderAch() {
    const ds = discP(), got = ACH.filter(a => achGot[a.id]).length;
    document.getElementById('achStats').textContent = gameOff ? 'Erfolge und Abstempeln sind ausgeschaltet.'
      : `${ds.length} ${ds.length === 1 ? 'Bau' : 'Bauten'} entdeckt · ${got} von ${ACH.length} Erfolgen`;
    let g0 = '';
    document.getElementById('achList').innerHTML = gameOff ? '' : ACH.map(a => {
      const [h, n] = prog(a), ok = !!achGot[a.id], tot = totalOf(a), head = a.g !== g0 ? `<div class="ach-g">${esc(a.g)}</div>` : ''; g0 = a.g;
      const canNext = !ok && a.nx && (a.m || a.near);
      return head + `<div class="achc${ok ? ' got' : ''}"><span class="ai">${ok ? '✓' : '🔒'}</span><div class="at"><b>${esc(a.t)}</b><div class="ac">${esc(condOf(a))}</div>`
        + (ok ? `<div class="atx">${esc(txtOf(a))}</div>` : `<div class="bar"><i style="width:${Math.min(100, Math.round(100 * h / n))}%"></i></div>`)
        + `<div class="an"><span>${ok ? 'erreicht am ' + new Date(achGot[a.id]).toLocaleDateString('de-CH') : h + ' von ' + n}${tot !== null ? ' · ' + tot.toLocaleString('de-CH') + ' im Kanton' : ''}</span>`
        + (canNext ? `<button type="button" class="next" data-a="${a.id}">${esc(a.nx)} ›</button>` : '') + '</div></div></div>';
    }).join('');
    const seen = ds.sort((x, y) => disc[y.id] - disc[x.id]);
    document.getElementById('achSeenH').hidden = gameOff || !seen.length;
    document.getElementById('achSeen').innerHTML = gameOff ? '' : seen.map(card).join('');
    document.getElementById('achOff').textContent = gameOff ? 'Erfolge und Abstempeln einschalten' : 'Erfolge und Abstempeln ausschalten';
  }
  const showObj = p => { document.getElementById('tabMap').click(); map.flyTo({ center: [p.lon, p.lat], zoom: Math.max(map.getZoom(), 16.5), duration: 1000 }); open(p.id); };
  document.getElementById('achList').addEventListener('click', e => {
    const b = e.target.closest('.next'); if (!b) return; const a = ACH.find(x => x.id === b.dataset.a); if (!a) return;
    let p = a.near ? a.near() : null;
    if (!p) { const c = map.getCenter(), from = me || { lon: c.lng, lat: c.lat };
      p = allP().filter(a.m).filter(q => !disc[q.id]).sort((u, v) => distM(from.lon, from.lat, u.lon, u.lat) - distM(from.lon, from.lat, v.lon, v.lat))[0]; }
    if (p) showObj(p); else say('Nichts gefunden.');
  });
  document.getElementById('achSeen').addEventListener('click', e => { const c = e.target.closest('.card'); if (c && byId[c.dataset.id]) showObj(byId[c.dataset.id].properties); });
  document.getElementById('achOff').onclick = () => { gameOff = !gameOff; lsPut('gameOff-v1', gameOff); renderAch(); };
  document.getElementById('tabAch').onclick = () => { if (theme) endTheme(false); app.classList.remove('tab-tours', 'theme-on'); app.classList.add('tab-ach'); tabs('tabAch'); renderAch(); document.getElementById('ach').scrollTop = 0; };

  // ---------- Suche
  const q = document.getElementById('q'), hits = document.getElementById('hits');
  q.addEventListener('search', () => { if (!q.value) hits.hidden = true; });
  let placeReq = 0; const placeCache = {};
  function fetchPlaces(s) {
    if (placeCache[s]) return Promise.resolve(placeCache[s]);
    const u = 'https://api3.geo.admin.ch/rest/services/api/SearchServer?type=locations&origins=gg25,gazetteer&limit=20&sr=4326&lang=de&searchText=' + encodeURIComponent(s);
    return fetch(u).then(r => r.json()).then(d => {
      const out = [], seen = new Set();
      (d.results || []).forEach(x => { const a = x.attrs || {}, lab = String(a.label || '');
        if (!/\(LU\)/.test(lab)) return; // nur Kanton Luzern
        if (a.origin === 'gazetteer' && a.objectclass !== 'TLM_SIEDLUNGSNAME') return; // nur Orte, Dörfer, Weiler
        const name = lab.replace(/<i>.*?<\/i>/g, '').replace(/<[^>]+>/g, '').replace(/\(LU\).*$/, '').trim();
        const gem = a.origin === 'gg25' ? '' : (lab.split(' - ')[1] || '').trim();
        const key = name.toLowerCase(); if (seen.has(key)) return; seen.add(key);
        const bb = /BOX\(([\d.]+) ([\d.]+),([\d.]+) ([\d.]+)\)/.exec(a.geom_st_box2d || '');
        out.push({ name, kind: a.origin === 'gg25' ? 'Gemeinde' : 'Ort', gem: gem && gem !== name ? gem : '', lon: a.lon, lat: a.lat, box: bb && a.origin === 'gg25' ? [[+bb[1], +bb[2]], [+bb[3], +bb[4]]] : null }); });
      return (placeCache[s] = out.slice(0, 5));
    }).catch(() => []);
  }
  let PL = [];
  q.addEventListener('input', () => {
    const s = q.value.trim().toLowerCase();
    if (s.replace(/[^a-zäöü]/g, '') === 'pilatusdrache') { hits.hidden = true; placeReq++; q.value = ''; q.blur(); pilatusDrache(); return; } // Easter Egg (Ueli 29.12.)
    if (s.length < 2) { hits.hidden = true; return; }
    const my = ++placeReq;
    fetchPlaces(s).then(pl => { if (my !== placeReq || hits.hidden) return; PL = pl; render(s); });
    PL = (placeCache[s] || []); render(s);
  });
  function render(s) {
    const rank = f => { const n = (f.properties.name || '').toLowerCase(); return n === s ? 0 : n.startsWith(s) ? 1 : new RegExp('\\b' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(n) ? 2 : n.includes(s) ? 3 : 4; };
    const r = ALL.filter(f => !f.properties.fleet && [f.properties.name, f.properties.typ, f.properties.adr, f.properties.gbez].join(' ').toLowerCase().includes(s))
      .sort((x, y) => rank(x) - rank(y) || (y.properties.bew - x.properties.bew)).slice(0, 12);
    const rg = GRP.filter(f => f.properties.name.toLowerCase().includes(s)).sort((x, y) => rank(x) - rank(y)).slice(0, 4);
    const rn = n => { n = n.toLowerCase(); return n === s ? 0 : n.startsWith(s) ? 1 : new RegExp('\\b' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(n) ? 2 : n.includes(s) ? 3 : 4; };
    // gemischt nach Treffergenauigkeit: Objekte/Ensembles fett, Orte normal
    const items = [
      ...rg.map((f, i) => ({ r: rn(f.properties.name), o: i, h: `<button type="button" class="h-obj" data-gid="${esc(f.properties.id)}"><b>${esc(f.properties.name)}</b><small>Ensemble · ${esc(f.properties.gem)}</small></button>` })),
      ...r.map((f, i) => ({ r: rn(titleOf(f.properties)), o: 10 + i, h: `<button type="button" class="h-obj" data-id="${esc(f.properties.id)}"><b>${esc(titleOf(f.properties))}</b><small>${esc([f.properties.typ, f.properties.name ? f.properties.adr : '', f.properties.gem].filter(Boolean).join(' · '))}</small></button>` })),
      ...PL.map((p, i) => ({ r: rn(p.name), o: 5 + i, h: `<button type="button" class="h-place" data-pl="${i}"><span class="pl-ic" aria-hidden="true"></span>${esc(p.name)}<small>${esc([p.kind, p.gem].filter(Boolean).join(' · '))}</small></button>` }))
    ].sort((x, y) => x.r - y.r || x.o - y.o);
    hits.innerHTML = items.length ? items.slice(0, 16).map(x => x.h).join('') : '<div class="empty" style="padding:12px 14px">Nichts gefunden.</div>';
    hits.hidden = false;
  }
  // Gemeinde in der Suche → Dorfkern statt ganze Gemeindefläche (Ueli 30.12.):
  // 1. Luzern: Altstadt. 2. genau eine (heutige) Pfarrkirche: dort. 3. sonst dichtester Kern (meiste Bauten im Umkreis von 300 m).
  const GEM_CORE = { 'Luzern': [8.3065, 47.0518] };
  function gemCore(name) {
    const nm = name.replace(/\s*\(LU\)$/, ''); if (GEM_CORE[nm]) return GEM_CORE[nm];
    const os = ALL.map(f => f.properties).filter(o => !o.fleet && !o.hid && (o.gem || '').replace(/\s*\(LU\)$/, '') === nm); if (!os.length) return null;
    const pk = os.filter(o => /pfarrkirche/i.test((o.name || '') + ' ' + (o.typ || '')) && !/\b(kloster|ehem|alte)\b/i.test(o.name || ''));
    if (pk.length === 1) return [pk[0].lon, pk[0].lat];
    let best = null, bn = -1; os.forEach(o => { const n = os.filter(x => distM(o.lon, o.lat, x.lon, x.lat) <= 300).length; if (n > bn) { bn = n; best = o; } });
    const nb = os.filter(x => distM(best.lon, best.lat, x.lon, x.lat) <= 300);
    return [nb.reduce((t, x) => t + x.lon, 0) / nb.length, nb.reduce((t, x) => t + x.lat, 0) / nb.length];
  }
  hits.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.pl !== undefined) { const p = PL[+b.dataset.pl]; hits.hidden = true; q.value = ''; q.blur(); setSearch(false);
      if (p.kind === 'Gemeinde') { const c = gemCore(p.name); if (c) { map.flyTo({ center: c, zoom: 15.5, duration: 1400 }); return; } }
      if (p.box) map.fitBounds(p.box, { padding: 40, duration: 1400, maxZoom: 15.5 }); else map.flyTo({ center: [p.lon, p.lat], zoom: 15.5, duration: 1400 }); return; }
    if (b.dataset.gid) { const g = grpById[b.dataset.gid].properties; hits.hidden = true; q.value = ''; q.blur(); setSearch(false);
      map.flyTo({ center: [g.lon, g.lat], zoom: 16, duration: 1400 }); map.once('moveend', () => openGroup(g.id)); return; }
    const p = byId[b.dataset.id].properties;
    hits.hidden = true; q.value = ''; q.blur(); setSearch(false);
    map.flyTo({ center: [p.lon, p.lat], zoom: 17.5, duration: 1400 });
    map.once('moveend', () => open(p.id));
  });
})();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
