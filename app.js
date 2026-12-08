(() => {
  // --- Kategorien und Icons
  const ICON = {
    sakral: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v18M7.5 8h9"/></svg>',
    oeffentlich: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 4l9 6.5"/><path d="M4.5 10.5V20M8 10.5V20M12 10.5V20M16 10.5V20M19.5 10.5V20M3 20.5h18"/></svg>',
    wohnbau: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V10"/><path d="M9.5 20.5v-6h5v6"/></svg>',
    landwirtschaft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20.5V10l9-6 9 6v10.5z"/><path d="M8 20.5v-7h8v7M8 13.5l8 7M16 13.5l-8 7"/></svg>',
    gewerbe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V11l4.5 2.7V11l4.5 2.7V11l4.5 2.7V21M3 21h18"/></svg>',
    andere: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="6"/></svg>'
  };
  const kind = k => /Kirchlich/.test(k) ? 'sakral' : /Wohn/.test(k) ? 'wohnbau' : /Landwirt/.test(k) ? 'landwirtschaft'
    : /Gewerbe|Industrie/.test(k) ? 'gewerbe' : /Öffentlich|Dienstleistung|Wehr|Verkehr/.test(k) ? 'oeffentlich' : 'andere';
  const BEW = { 3: 'schützenswert', 2: 'erhaltenswert', 1: 'Dokumentation', 0: 'nicht bewertet' };
  const COL = { 3: '#0B1E5B', 2: '#2F6BEB', 1: '#A3A29C', 0: '#A3A29C' };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const titleOf = p => p.name || p.gbez || p.adr || p.typ || 'Objekt ohne Namen';
  const yearTxt = p => p.bj ? String(p.bj) : (p.bp ? p.bp.replace('Vor', 'vor') : '');
  const band = p => {
    if (p.bj) return p.bj < 1500 ? 0 : p.bj < 1800 ? 1 : p.bj < 1915 ? 2 : p.bj < 1946 ? 3 : 4;
    if (p.bp === '1919-1945') return 3;
    if (/^(19[4-9]|20)/.test(p.bp || '')) return 4;
    return -1;
  };
  const BAND_COL = ['#0B1E5B', '#1D3FAF', '#2F6BEB', '#74A2F6', '#BCD2FB'];
  let mode = 'bew', year = null, histOn = true;
  const existed = p => {
    if (year === null) return true;
    if (p.bj) return p.bj <= year;
    if (/^vor 1919$/i.test(p.bp || '')) return year >= 1919;
    const m = /^(\d{4})-(\d{4})$/.exec(p.bp || ''); if (m) return year >= +m[2];
    return false;
  };
  // Historische Karten (swisstopo WMTS, Zeitreise)
  const WMTS = (layer, time) => `https://wmts.geo.admin.ch/1.0.0/${layer}/default/${time}/3857/{z}/{x}/{y}.png`;
  const HIST = {
    1970: { url: WMTS('ch.swisstopo.pixelkarte-farbe-pk25.noscale', 1970), label: 'Landeskarte 1970' },
    1960: { url: WMTS('ch.swisstopo.pixelkarte-farbe-pk25.noscale', 1960), label: 'Landeskarte 1960' },
    1930: { url: WMTS('ch.swisstopo.hiks-siegfried', 1930), label: 'Siegfriedkarte 1930' },
    1880: { url: WMTS('ch.swisstopo.hiks-siegfried', 1880), label: 'Siegfriedkarte 1880' },
    1864: { url: WMTS('ch.swisstopo.hiks-dufour', 'current'), label: 'Dufourkarte (1. Ausgabe)' }
  };

  const q = document.getElementById('q'), hits = document.getElementById('hits');
  q.addEventListener('search', () => { if (!q.value) hits.hidden = true; });
  // --- Karte (swisstopo, grau)
  const map = new maplibregl.Map({
    container: 'map',
    style: 'https://vectortiles.geo.admin.ch/styles/ch.swisstopo.basemap.vt/style.json',
    center: [8.3093, 47.0502], zoom: 15, maxZoom: 19, minZoom: 10, attributionControl: false
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
  map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: '© swisstopo · Daten: Kanton Luzern, Bauinventar/Denkmalverzeichnis und kGWR (Open-By)' }), 'bottom-left');

  let ALL = [], BAGR = {}, filt = 'alle', gem = 'Luzern';
  const byId = {};

  let mapReady = false, dataReady = false;
  const tryStart = () => { if (mapReady && dataReady) setup(); };
  map.on('load', () => { mapReady = true; tryStart(); });
  Promise.all([fetch('data/objekte.geojson').then(r => r.json()), fetch('data/baugruppen.geojson').then(r => r.json())])
    .then(([obj, bg]) => {
      ALL = obj.features;
      ALL.forEach(f => { const p = f.properties; p.g = f.geometry.type; p.kind = kind(p.kat); p.band = band(p); byId[p.id] = f; });
      bg.features.forEach(f => BAGR[f.properties.id] = f.properties.name);
      dataReady = true; tryStart();
    });

  const pointsFC = list => ({ type: 'FeatureCollection', features: list.map(f => ({
    type: 'Feature', geometry: { type: 'Point', coordinates: [f.properties.lon, f.properties.lat] }, properties: f.properties })) });
  const passes = p => existed(p) && (filt === 'alle' || (filt === 'kdv' ? p.kdv === 1 : String(p.bew) === filt));

  function setup() {
    map.addSource('shapes', { type: 'geojson', data: { type: 'FeatureCollection', features: ALL } });
    map.addSource('pts', { type: 'geojson', data: pointsFC(ALL), cluster: true, clusterMaxZoom: 14, clusterRadius: 44 });
    const colorExpr = colorFor(mode);
    map.addLayer({ id: 'fill', type: 'fill', source: 'shapes', minzoom: 15.5, filter: ['==', ['geometry-type'], 'Polygon'],
      paint: { 'fill-color': colorExpr, 'fill-opacity': 0.85, 'fill-outline-color': '#ffffff' } });
    map.addLayer({ id: 'lines', type: 'line', source: 'shapes', minzoom: 15.5, filter: ['==', ['geometry-type'], 'LineString'],
      paint: { 'line-color': colorExpr, 'line-width': 4 } });
    map.addLayer({ id: 'clusters', type: 'circle', source: 'pts', filter: ['has', 'point_count'],
      paint: { 'circle-color': '#111', 'circle-radius': ['step', ['get', 'point_count'], 15, 20, 19, 100, 24], 'circle-stroke-width': 2, 'circle-stroke-color': '#fff' } });
    map.addLayer({ id: 'dots', type: 'circle', source: 'pts', filter: ['all', ['!', ['has', 'point_count']], ['any', ['<', ['zoom'], 15.5], ['==', ['get', 'g'], 'Point']]],
      paint: { 'circle-color': colorExpr, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 4, 16, 7], 'circle-stroke-width': 2, 'circle-stroke-color': '#fff' } });

    ['fill', 'lines', 'dots'].forEach(l => {
      map.on('click', l, e => open(e.features[0].properties.id));
      map.on('mouseenter', l, () => map.getCanvas().style.cursor = 'pointer');
      map.on('mouseleave', l, () => map.getCanvas().style.cursor = '');
    });
    map.on('click', 'clusters', e => {
      const f = e.features[0];
      map.getSource('pts').getClusterExpansionZoom(f.properties.cluster_id).then(z => map.easeTo({ center: f.geometry.coordinates, zoom: z + 0.3 }));
    });
    map.on('moveend', list);
    map.on('movestart', () => { hits.hidden = true; });
    applyFilter();
  }

  function colorFor(m) {
    return m === 'bew' ? ['match', ['get', 'bew'], 3, COL[3], 2, COL[2], COL[1]]
      : ['match', ['get', 'band'], 0, BAND_COL[0], 1, BAND_COL[1], 2, BAND_COL[2], 3, BAND_COL[3], 4, BAND_COL[4], '#C9C7BF'];
  }
  const cardCol = p => mode === 'bew' ? (COL[p.bew] || COL[1]) : (BAND_COL[p.band] || '#C9C7BF');
  function setMode(m) {
    mode = m;
    const e = colorFor(m);
    map.setPaintProperty('fill', 'fill-color', e); map.setPaintProperty('lines', 'line-color', e); map.setPaintProperty('dots', 'circle-color', e);
    document.querySelectorAll('#legend .tabs button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
    document.getElementById('lgBew').hidden = m !== 'bew'; document.getElementById('lgBj').hidden = m === 'bew';
    list();
  }
  document.getElementById('legend').addEventListener('click', e => { const b = e.target.closest('button[data-m]'); if (b && map.getLayer('fill')) setMode(b.dataset.m); });

  function setHist() {
    if (map.getLayer('hist')) map.removeLayer('hist');
    if (map.getSource('hist')) map.removeSource('hist');
    const h = year !== null ? HIST[year] : null;
    const btn = document.getElementById('histBtn');
    if (year === null) { btn.hidden = true; return; }
    btn.hidden = false;
    if (!h) { btn.className = 'hist-btn none'; btn.textContent = 'Keine Karte vor 1864'; return; }
    btn.className = 'hist-btn' + (histOn ? ' on' : '');
    btn.textContent = (histOn ? 'Karte ' : 'Karte zeigen: ') + h.label;
    if (!histOn) return;
    map.addSource('hist', { type: 'raster', tiles: [h.url], tileSize: 256, attribution: '© swisstopo' });
    map.addLayer({ id: 'hist', type: 'raster', source: 'hist', paint: { 'raster-opacity': 1, 'raster-fade-duration': 200 } }, 'fill');
  }
  document.getElementById('histBtn').addEventListener('click', () => { if (!HIST[year]) return; histOn = !histOn; setHist(); });
  document.getElementById('wheel').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !map.getLayer('fill')) return;
    year = b.dataset.y === 'heute' ? null : +b.dataset.y;
    document.querySelectorAll('#wheel button').forEach(x => x.classList.toggle('on', x === b));
    histOn = true; setHist(); applyFilter();
    if (year !== null && mode !== 'bj') setMode('bj');
  });

  function applyFilter() {
    const sel = ALL.filter(f => passes(f.properties));
    map.getSource('shapes').setData({ type: 'FeatureCollection', features: sel });
    map.getSource('pts').setData(pointsFC(sel));
    list();
  }

  // --- Liste «In deiner Nähe»
  const row = document.getElementById('row'), count = document.getElementById('count');
  function list() {
    const b = map.getBounds(), c = map.getCenter();
    const vis = ALL.filter(f => passes(f.properties) && b.contains([f.properties.lon, f.properties.lat]));
    count.textContent = vis.length;
    if (map.getZoom() < 13.5) { row.innerHTML = '<div class="empty">Näher heranzoomen, um Gebäude zu sehen.</div>'; return; }
    const d = f => (f.properties.lon - c.lng) ** 2 + ((f.properties.lat - c.lat) * 1.5) ** 2;
    const top = vis.sort((a, z) => d(a) - d(z)).slice(0, 30);
    row.innerHTML = top.length ? top.map(f => {
      const p = f.properties;
      const sub = [p.name || p.gbez ? p.typ : p.typ || p.kat, yearTxt(p)].filter(Boolean).join(' · ');
      return `<div class="card" data-id="${esc(p.id)}"><div class="th${mode !== 'bew' && p.band >= 3 ? ' lt' : ''}" style="background:${cardCol(p)}">${ICON[p.kind]}</div>
        <div class="meta">${esc(BEW[p.bew])}${p.kdv ? ' · KDV' : ''}</div><h4>${esc(titleOf(p))}</h4><p>${esc(sub)}</p></div>`;
    }).join('') : '<div class="empty">Hier keine Objekte. Karte verschieben.</div>';
    row.scrollLeft = 0;
  }
  row.addEventListener('click', e => { const c = e.target.closest('.card'); if (c) open(c.dataset.id); });

  // --- Detail
  const sheet = document.getElementById('sheet');
  function open(id) {
    const f = byId[id]; if (!f) return; const p = f.properties;
    document.getElementById('hero').style.background = cardCol(p);
    document.getElementById('heroIc').innerHTML = ICON[p.kind];
    document.getElementById('dEyebrow').textContent = BEW[p.bew] + (p.kdv ? ' · Kantonales Denkmalverzeichnis' : '');
    document.getElementById('dTitle').textContent = titleOf(p);
    const place = (p.name || p.gbez) && p.adr ? p.adr + ', ' + (p.plz || p.gem) : (p.plz || p.gem);
    document.getElementById('dSub').textContent = place + (p.bagr && BAGR[p.bagr] ? ' · Baugruppe «' + BAGR[p.bagr] + '»' : '');
    document.getElementById('dFacts').innerHTML = [['Baugattung', p.typ], ['Baujahr', yearTxt(p)], ['Kategorie', p.kat], ['Bewertung', BEW[p.bew]]]
      .filter(x => x[1]).map(([k, v]) => `<div class="fact"><span>${k}</span>${esc(v)}</div>`).join('');
    document.getElementById('dSrc').innerHTML = 'Quelle: Bauinventar und Kantonales Denkmalverzeichnis, Kanton Luzern (Geodatenshop, Nutzung «Open-By»). Adresse und Baujahr: Kantonales Gebäude- und Wohnungsregister (kGWR), öffentlich. Das Baujahr im Register kann bei alten oder umgebauten Bauten vom tatsächlichen Baujahr abweichen. '
      + 'Vollständige Angaben in der <a href="https://map.geo.lu.ch/kulturgueter/denkmaeler" target="_blank" rel="noopener">Karte des Kantons</a>.';
    sheet.scrollTop = 0; sheet.classList.add('open'); sheet.setAttribute('aria-hidden', 'false');
  }
  document.getElementById('close').onclick = () => { sheet.classList.remove('open'); sheet.setAttribute('aria-hidden', 'true'); };

  // --- Filter, Orte, Suche
  document.getElementById('chips').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    document.querySelectorAll('#chips button').forEach(x => x.classList.toggle('on', x === b));
    filt = b.dataset.f; applyFilter();
  });
  document.getElementById('places').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    document.querySelectorAll('#places button').forEach(x => x.classList.toggle('on', x === b));
    gem = b.dataset.g;
    if (gem === 'Luzern') map.flyTo({ center: [8.3093, 47.0502], zoom: 15, duration: 1400 });
    else map.flyTo({ center: [8.1920, 47.1356], zoom: 16, duration: 1400 });
  });
  
  q.addEventListener('input', () => {
    const s = q.value.trim().toLowerCase();
    if (s.length < 2) { hits.hidden = true; return; }
    const r = ALL.filter(f => [f.properties.name, f.properties.typ, f.properties.adr, f.properties.gbez].join(' ').toLowerCase().includes(s)).slice(0, 12);
    hits.innerHTML = r.length ? r.map(f => `<button data-id="${esc(f.properties.id)}">${esc(titleOf(f.properties))}<small>${esc([f.properties.name ? f.properties.adr : '', f.properties.gem, BEW[f.properties.bew]].filter(Boolean).join(' · '))}</small></button>`).join('')
      : '<div class="empty">Nichts gefunden.</div>';
    hits.hidden = false;
  });
  hits.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const p = byId[b.dataset.id].properties;
    hits.hidden = true; q.value = ''; q.blur();
    map.flyTo({ center: [p.lon, p.lat], zoom: 17.5, duration: 1400 });
    map.once('moveend', () => open(p.id));
  });
})();
