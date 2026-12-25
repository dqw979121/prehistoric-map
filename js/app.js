/* 洪荒纪年 · 前端逻辑（Leaflet + 原生 JS，无构建步骤） */
(function () {
  'use strict';
  const YEAR_TOP = 10000;   // 滑块顶端：公元前10000年
  const YEAR_BOTTOM = 1046; // 滑块底端：公元前1046年
  const SPAN = YEAR_TOP - YEAR_BOTTOM;

  const state = { year: YEAR_TOP, playing: false, speed: 1, selected: null, ready: false, cultureKey: null, siteKey: null, dynastyKey: null, overviewSig: null };
  let cultures = [], sites = [], timeline = [], geo = null, cultureById = new Map(), siteById = new Map();
  let dynasties = [], dynastyGeo = null, dynastyById = new Map();
  let map, cultureGroup, siteGroup, dynastyGroup;
  const basemapLayers = [];
  // ------------------------------------------------------------ 中/英 双语（默认中文；英文翻译数据在 data/i18n_en.json）
  let currentLang = 'zh';
  let EN = { ui: {}, cultures: {}, sites: {}, dynasties: {}, timeline: {}, provinces: {}, levels: {}, periods: {}, regions: {}, sources: {}, confidences: {} };
  function isEn() { return currentLang === 'en'; }
  function tr(zh, en) { return isEn() ? en : zh; }
  function isMobileLayout() { return window.matchMedia('(max-width: 900px)').matches; }
  function updateInfoToggle() {
    const b = $('btnInfoToggle'); if (!b) return;
    const st = $('stage'); const open = !!(st && st.classList.contains('panel-open'));
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
    b.textContent = open ? tr('▼ 收起', '▼ Hide') : tr('▲ 概览', '▲ Overview');
    b.title = open ? tr('收起说明面板', 'Hide information panel') : tr('展开说明面板', 'Show information panel');
  }
  function setInfoPanelOpen(open) {
    const st = $('stage'); if (!st) return;
    st.classList.toggle('panel-open', !!open);
    updateInfoToggle();
  }
  function cultureName(c) { return isEn() && EN.cultures[c.id] && EN.cultures[c.id].name ? EN.cultures[c.id].name : c.name; }
  function cultureLabel(c) { return isEn() ? ((EN.cultures[c.id] && (EN.cultures[c.id].label || EN.cultures[c.id].name)) || c.name) : shortLabel(c.name); }
  function cultureSummary(c) { return isEn() && EN.cultures[c.id] && EN.cultures[c.id].summary ? EN.cultures[c.id].summary : c.summary; }
  function culturePeriod(c) { return isEn() ? ((EN.cultures[c.id] && EN.cultures[c.id].period) || EN.periods[c.period] || c.period) : c.period; }
  function cultureRegion(c) { return isEn() ? (EN.regions[c.region] || c.region) : c.region; }
  function cultureConfidence(c) { return isEn() ? (EN.confidences[c.confidence] || 'Medium (approximate; schematic range)') : c.confidence; }
  function siteName(s) { return isEn() && EN.sites[s.id] && EN.sites[s.id].name ? EN.sites[s.id].name : s.name; }
  function siteLabel(s) { if (!isEn()) return shortSiteLabel(s.name); const e = EN.sites[s.id]; return (e && (e.label || e.name)) || s.name; }
  function siteProvince(s) { return isEn() ? ((EN.sites[s.id] && EN.sites[s.id].province) || EN.provinces[s.province] || s.province) : s.province; }
  function siteLevel(s) { return isEn() ? ((EN.sites[s.id] && EN.sites[s.id].level) || EN.levels[s.level] || s.level) : s.level; }
  function siteNote(s) { return isEn() && EN.sites[s.id] && EN.sites[s.id].note ? EN.sites[s.id].note : s.note; }
  function dynastyName(d) { return isEn() && EN.dynasties[d.id] && EN.dynasties[d.id].name ? EN.dynasties[d.id].name : d.name; }
  function dynastyLabel(d) { return isEn() ? ((EN.dynasties[d.id] && (EN.dynasties[d.id].label || EN.dynasties[d.id].name)) || d.label || d.name) : (d.label || d.name); }
  function dynastySummary(d) { return isEn() && EN.dynasties[d.id] && EN.dynasties[d.id].summary ? EN.dynasties[d.id].summary : d.summary; }
  function sourceList(arr) { if (!isEn()) return arr || []; return (arr || []).map(x => (EN.sources && EN.sources[x]) || tr(x, 'Compiled from public sources (approximate)')); }
  function timelineText(note) { if (!note) return ''; if (note.editorial) return note.text; return (isEn() && EN.timeline && EN.timeline[note._i] != null) ? EN.timeline[note._i] : note.text; }
  // 本站修订后的年代口径与视频OCR原文在少数时段不一致（二里头/二里岗/晚商边界）；这些时段改显“本站校正”说明，避免右侧面板与地图矛盾。
  function editorialNote(year) {
    if (year >= 1751 && year <= 1850) return {
      zh: '【本站校正】本站年代口径：二里头文化定为约前1750—前1600年。前1850—前1751年二里头文化尚未在本图出现；夏朝（约前2070—前1600年）已进入前期，二里头遗址为夏都的讨论属于约前1750年以后。原视频OCR的“二里头文化兴起”在本站口径下后移至约前1750年。',
      en: 'Editorial note: In this atlas Erlitou culture is dated c. 1750–1600 BCE. It does not yet appear on the map during 1850–1751 BCE: the Xia dynasty (c. 2070–1600 BCE) is already in its earlier phase, and discussion of Erlitou as a Xia capital concerns the period after c. 1750 BCE. The reference video’s OCR date for the rise of Erlitou culture is therefore moved back to c. 1750 BCE here.' };
    if (year >= 1520 && year <= 1600) return {
      zh: '【本站校正】本站年代口径：前1600年夏朝结束、商朝（早、中期）开始；二里头文化约前1750—前1600年退场，二里岗文化（早商）与盘龙城文化约前1600—前1350年在场（郑州商城、偃师商城、盘龙城等）。原视频OCR把二里头四期及二里岗文化的出现排在约前1600—前1500年；本图按修订口径把商代早、中期的起点统一到前1600年，与王朝层“商朝（早、中期）”一致。',
      en: 'Editorial note: In this atlas 1600 BCE marks the end of the Xia dynasty and the beginning of the Shang (Early–Middle period): Erlitou culture (c. 1750–1600 BCE) leaves the map, while Erligang culture (early Shang) and Panlongcheng culture (c. 1600–1350 BCE) are present (Zhengzhou Shang City, Yanshi Shang City, Panlongcheng, etc.). The reference video’s OCR places Erlitou Phase IV and the appearance of Erligang around 1600–1500 BCE; here the start of Early–Middle Shang is unified at 1600 BCE to match the dynastic layer.' };
    if (year >= 1300 && year <= 1350) return {
      zh: '【本站校正】本站年代口径：前1350年起进入王朝层“商朝（晚商）”（约前1350—前1046年），二里岗文化、盘龙城文化在前1350年退场，晚商以殷墟为都；传统上盘庚迁殷约在前1300年，属晚商前期。原视频OCR关于“白家庄期崩溃／中商三期”的叙述，在本图中不再另立“中商”分期；此前的前1400—前1351年仍属于商朝（早、中期）。',
      en: 'Editorial note: In this atlas the Late Shang period of the dynastic layer begins at 1350 BCE (c. 1350–1046 BCE): Erligang and Panlongcheng cultures leave the map, and the Late Shang court is based at Yinxu. The traditional date of Pan Geng’s move to Yin, c. 1300 BCE, falls within the early part of this period. The reference video’s OCR wording about the “Baijiazhuang collapse / Middle Shang Phase III” is not shown as a separate Middle Shang layer here; 1400–1351 BCE still belongs to Shang (Early–Middle).' };
    return null;
  }

  const $ = (id) => document.getElementById(id);
  const info = $('info');
  const track = $('track');
  const handle = $('handle');
  const railFill = $('railFill');

  // ---------------------------------------------------- 工具
  function isActive(item, year) { return item.start_bce >= year && (year > item.end_bce || item.end_bce <= YEAR_BOTTOM); }
  function pctOf(bce) { return (YEAR_TOP - bce) / SPAN * 100; }
  function bpText(bce) {
    const bp = bce + 1950;
    if (isEn()) {
      if (bp >= 10000) return 'c. ' + (bp / 1000).toFixed(1) + 'k years BP';
      return 'c. ' + Math.round(bp / 100) * 100 + ' years BP';
    }
    if (bp >= 10000) return '距今约 ' + (bp / 10000).toFixed(1) + ' 万年';
    return '距今约 ' + Math.round(bp / 100) * 100 + ' 年';
  }
  function eraOf(bce) {
    if (isEn()) {
      if (bce > 7000) return 'Early–Middle Neolithic transition';
      if (bce > 5000) return 'Middle Neolithic';
      if (bce >= 3000) return 'Late Neolithic';
      if (bce >= 2000) return 'Chalcolithic (Copper–Stone Age)';
      return 'Bronze Age · Xia–Shang';
    }
    if (bce > 7000) return '新石器时代早期至中期过渡';
    if (bce > 5000) return '新石器时代中期';
    if (bce >= 3000) return '新石器时代晚期';
    if (bce >= 2000) return '铜石并用时代';
    return '青铜时代 · 夏商';
  }
  function yearRangeText(c) {
    const a = c.start_bce, b = c.end_bce;
    return tr('约公元前 ' + a + ' — 前 ' + b + ' 年', 'c. ' + a + '–' + b + ' BCE');
  }
  function isMajorSite(s) {
    return /命名地|世界文化遗产|全国重点文物保护单位|都邑/.test(s.level);
  }
  function colorWithAlpha(hex, alpha) {
    const h = hex.replace('#', '');
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }
  function shade(hex, k) { // k<0 变深
    const h = hex.replace('#', '');
    let r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    r = Math.max(0, Math.min(255, Math.round(r * (1 + k))));
    g = Math.max(0, Math.min(255, Math.round(g * (1 + k))));
    b = Math.max(0, Math.min(255, Math.round(b * (1 + k))));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function shortLabel(name) {
    return String(name).replace(/（[^）]*）/g, '').replace(/文化$|类型$|遗存$/, '').trim();
  }
  function shortSiteLabel(name) {
    return String(name).replace(/（[^）]*）/g, '').trim();
  }

  // ------------------------------------------------------------ 加载数据
  async function loadAll() {
    // 本地直接双击 index.html 时，如果本地测试服务器已在运行，就自动转到它
    if (location.protocol === 'file:') {
      try {
        await fetch('http://127.0.0.1:8000/', { mode: 'no-cors', cache: 'no-store' });
        location.replace('http://127.0.0.1:8000/' + location.search + location.hash);
        return;
      } catch (_) { /* 服务器没开：继续走下面的加载失败提示 */ }
    }
    const [c, s, t, g, dy, dg, land, rivers, lakes, provinces, i18nEn] = await Promise.all([
      fetch('data/cultures.json').then(r => r.json()),
      fetch('data/sites.json').then(r => r.json()),
      fetch('data/timeline.json').then(r => r.json()),
      fetch('data/culture_phases.geojson').then(r => r.json()),
      fetch('data/dynasties.json').then(r => r.json()),
      fetch('data/dynasty_ranges.geojson').then(r => r.json()),
      fetch('basemap/land.geojson').then(r => r.json()),
      fetch('basemap/rivers.geojson').then(r => r.json()),
      fetch('basemap/lakes.geojson').then(r => r.json()),
      fetch('basemap/provinces.geojson').then(r => r.json()),
      fetch('data/i18n_en.json').then(r => r.json()),
    ]);
    cultures = c; sites = s; timeline = t.items || t; geo = g; dynasties = dy; dynastyGeo = dg;
    if (i18nEn) EN = Object.assign({ ui: {}, cultures: {}, sites: {}, dynasties: {}, timeline: {}, provinces: {}, levels: {}, periods: {}, regions: {}, sources: {}, confidences: {} }, i18nEn);
    timeline.forEach((it, i) => { it._i = i; });
    const urlp = new URLSearchParams(location.search);
    currentLang = urlp.get('lang') === 'en' ? 'en' : 'zh';
    dynasties.forEach(x => dynastyById.set(x.id, x));
    state.labelArea = new Map();
    geo.features.forEach(f => {
      const id = f.properties.culture_id;
      const ring = f.geometry.coordinates[0];
      let minx = 999, maxx = -999, miny = 999, maxy = -999;
      for (const p of ring) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }
      state.labelArea.set(id, (state.labelArea.get(id) || 0) + (maxx - minx) * (maxy - miny));
    });
    cultures.forEach(x => cultureById.set(x.id, x));
    sites.forEach(x => siteById.set(x.id, x));
    initMap(land, rivers, lakes, provinces);
    initTimeline();
    initControls();
    initMusic();
    applyStaticLanguage();
    const params = urlp;
    const y = parseInt(params.get('year'), 10);
    state.year = (Number.isFinite(y) && y >= YEAR_BOTTOM && y <= YEAR_TOP) ? y : YEAR_TOP;
    state.ready = true;
    $('boot').classList.add('hide');
    setYear(state.year, true);
    var pc = params.get('culture'), ps = params.get('site');
    if (pc && cultureById.has(pc)) state.selected = { type: 'culture', id: pc };
    else if (ps && siteById.has(ps)) state.selected = { type: 'site', id: ps };
    if (state.selected) { renderInfo(); refreshCultures(); refreshSites(); }
    startPlay(); // 打开页面即默认播放年代演进
  }

  // ------------------------------------------------------------ 地图
  function initMap(land, rivers, lakes, provinces) {
    map = L.map('map', {
      zoomControl: false, attributionControl: false, minZoom: 3.0, maxZoom: 8.5,
      zoomSnap: 0.25, zoomDelta: 0.5, wheelPxPerZoomLevel: 110, worldCopyJump: false,
      preferCanvas: false, fadeAnimation: false, zoomAnimation: true,
      doubleClickZoom: true, tapHold: false, touchZoom: true, dragging: true,
    });
    ['pLand:210', 'pProvince:230', 'pWater:250', 'pCulture:320', 'pDynasty:335', 'pSite:430'].forEach(pair => {
      const [name, z] = pair.split(':');
      const p = map.createPane(name); p.style.zIndex = z;
    });
    // 底图：比首版稍加重（国界/海岸、河湖、省界更清楚一些，但仍不抢遗址与文化）
    const styleLand = { stroke: true, color: '#9c8865', weight: 1.15, opacity: 0.95, fillColor: '#f2ecd8', fillOpacity: 1 };
    L.geoJSON(land, { pane: 'pLand', interactive: false, style: styleLand }).addTo(map);
    L.geoJSON(lakes, { pane: 'pWater', interactive: false, style: { stroke: true, color: '#7fa8b8', weight: 0.85, fillColor: '#b9d3dc', fillOpacity: 1, opacity: 0.95 } }).addTo(map);
    L.geoJSON(rivers, { pane: 'pWater', interactive: false, style: { stroke: true, color: '#5c8fa7', weight: 1.05, opacity: 0.82, fill: false } }).addTo(map);
    L.geoJSON(provinces, { pane: 'pProvince', interactive: false, style: { stroke: true, color: '#947d56', weight: 0.95, opacity: 0.78, dashArray: '4 4', fill: false } }).addTo(map);

    cultureGroup = L.layerGroup().addTo(map);
    dynastyGroup = L.layerGroup().addTo(map);
    siteGroup = L.layerGroup().addTo(map);

    const isWide = window.innerWidth > 900;
    map.fitBounds([[17.5, 74], [50.5, 135.5]], {
      paddingTopLeft: isWide ? [28, 26] : [10, 26],
      paddingBottomRight: isWide ? [396, 26] : [10, Math.round(window.innerHeight * 0.21)],
      animate: false,
    });
    map.on('click', () => {
      if (state.selected) { state.selected = null; renderInfo(); refreshCultures(); refreshSites(); refreshDynasties(); }
    });
    map.on('zoomend', () => { if (state.ready) { refreshCultures(); refreshSites(); refreshDynasties(); } });
  }

  // 文化标注的避让：同名标注挤在一起时，保留面积较大的文化，小的先隐去，可在右侧清单里找到
  function labelWeight(id) { return (state.labelArea && state.labelArea.get(id)) || 0; }
  function resolveLabelCollisions() {
    const els = Array.from(document.querySelectorAll('.culture-label, .site-name-label, .dynasty-label'));
    if (!els.length) return;
    const rk = el => el.dataset.kind === 'site' ? 3 : el.dataset.kind === 'dynasty' ? 2 : 1;
    const sorted = els.slice().sort((a, b) => {
      const ka = rk(a), kb = rk(b);
      if (ka !== kb) return kb - ka; // 遗址名最优先，其次王朝名，再次文化名
      return labelWeight(b.dataset.culture) - labelWeight(a.dataset.culture);
    });
    const kept = [];
    for (const el of sorted) {
      el.style.visibility = 'visible';
      const r = el.getBoundingClientRect();
      const pad = 4;
      let hit = false;
      for (const k of kept) {
        if (!(r.right + pad < k.left || r.left - pad > k.right || r.bottom + pad < k.top || r.top - pad > k.bottom)) { hit = true; break; }
      }
      // 没有文化归属的遗址名一律显示（用不同方位错开）；文化名与它们冲突时隐藏文化名
      const forceShow = el.dataset.kind === 'site' || el.dataset.kind === 'dynasty';
      if (hit && !forceShow) el.style.visibility = 'hidden'; else kept.push(r);
    }
  }

  // 只有“在场集合/选中态”发生变化时才重建图层与清单，播放时避免每帧重建 DOM
  function cultureLayerKey() {
    const sel = state.selected && state.selected.type === 'culture' ? state.selected.id : '';
    const ids = [];
    for (const c of cultures) if (isActive(c, state.year)) ids.push(c.id + (c.id === sel ? '*' : ''));
    return ids.join(',');
  }
  function siteLayerKey() {
    const sel = state.selected && state.selected.type === 'site' ? state.selected.id : '';
    const ids = [];
    for (const s of sites) if (isActive(s, state.year)) ids.push(s.id + (s.id === sel ? '*' : ''));
    return ids.join(',');
  }

  // ------------------------------------------------------------ 王朝层（第三层，虚线）
  function dynastyLayerKey() {
    const sel = state.selected && state.selected.type === 'dynasty' ? state.selected.id : '';
    const ids = [];
    for (const d of dynasties) if (isActive(d, state.year)) ids.push(d.id + (d.id === sel ? '*' : ''));
    return ids.join(',');
  }
  function refreshDynasties() {
    if (!dynastyGroup) return;
    dynastyGroup.clearLayers();
    const selected = state.selected && state.selected.type === 'dynasty' ? state.selected.id : null;
    const by = new Map();
    for (const f of (dynastyGeo ? dynastyGeo.features : [])) {
      const id = f.properties.dynasty_id; if (!by.has(id)) by.set(id, []); by.get(id).push(f);
    }
    for (const d of dynasties) {
      if (!isActive(d, state.year)) continue;
      const feats = by.get(d.id) || []; if (!feats.length) continue;
      const isSel = selected === d.id;
      const layer = L.geoJSON({ type: 'FeatureCollection', features: feats }, { pane: 'pDynasty', style: {
        stroke: true, color: d.color, weight: isSel ? 3.2 : 2.2, opacity: 0.9, dashArray: '9 5',
        fill: true, fillColor: d.color, fillOpacity: isSel ? 0.09 : 0.04, lineCap: 'round',
      }});
      let idx = 0;
      layer.eachLayer(l => {
        if (idx === 0) {
          const doff = d.id === 'late_shang' ? L.point(-72, 26) : L.point(0, 0);
          l.bindTooltip(esc(dynastyLabel(d)), { permanent: true, direction: 'center', offset: doff, className: 'dynasty-label', opacity: 1, interactive: false });
        }
        idx++;
        l.on('click', (e) => { if (e.originalEvent) L.DomEvent.stopPropagation(e.originalEvent); selectDynasty(d.id); });
        l.on('mouseover', () => { if (selected !== d.id) l.setStyle({ weight: 2.8, fillOpacity: 0.08 }); });
        l.on('mouseout', () => { if (selected !== d.id) l.setStyle({ weight: 2.2, fillOpacity: 0.04 }); });
      });
      dynastyGroup.addLayer(layer);
      layer.eachLayer(l => { const tt = l.getTooltip(); const el = tt && tt.getElement(); if (el) { el.dataset.kind = 'dynasty'; el.dataset.dynasty = d.id; } });
    }
    state.dynastyKey = dynastyLayerKey();
    requestAnimationFrame(() => requestAnimationFrame(resolveLabelCollisions));
  }

  function refreshCultures() {
    if (!cultureGroup) return;
    cultureGroup.clearLayers();
    const selected = state.selected && state.selected.type === 'culture' ? state.selected.id : null;
    const showLabel = map.getZoom() >= 3.5;
    const featuresByCulture = new Map();
    for (const f of geo.features) {
      const id = f.properties.culture_id;
      if (!featuresByCulture.has(id)) featuresByCulture.set(id, []);
      featuresByCulture.get(id).push(f);
    }
    for (const c of cultures) {
      if (!isActive(c, state.year)) continue;
      const feats = featuresByCulture.get(c.id) || [];
      if (!feats.length) continue;
      const isSel = selected === c.id;
      const layer = L.geoJSON({ type: 'FeatureCollection', features: feats }, {
        pane: 'pCulture',
        style: {
          stroke: true, color: shade(c.color, -0.22), weight: isSel ? 2.2 : 0.9,
          opacity: isSel ? 0.95 : 0.5, fillColor: c.color, fillOpacity: isSel ? 0.5 : 0.27,
          lineCap: 'round', lineJoin: 'round',
        },
      });
      let partIndex = 0;
      layer.eachLayer(l => {
        if (partIndex === 0) {
          l.bindTooltip(esc(cultureLabel(c)), {
            permanent: true, direction: 'center', className: 'culture-label', opacity: 1, interactive: false,
          });
        }
        partIndex++;
        l.on('click', (e) => {
          if (e.originalEvent) L.DomEvent.stopPropagation(e.originalEvent);
          selectCulture(c.id);
        });
        l.on('mouseover', () => { if (selected !== c.id) l.setStyle({ fillOpacity: 0.38, weight: 1.5, opacity: 0.7 }); });
        l.on('mouseout', () => { if (selected !== c.id) l.setStyle({ fillOpacity: 0.27, weight: 0.9, opacity: 0.5 }); });
      });
      cultureGroup.addLayer(layer);
      layer.eachLayer(l => {
        const tt = l.getTooltip(); const el = tt && tt.getElement();
        if (el) { el.dataset.culture = c.id; el.dataset.kind = 'culture'; }
      });
    }
    state.cultureKey = cultureLayerKey();
    requestAnimationFrame(() => requestAnimationFrame(resolveLabelCollisions));
  }

  function refreshSites() {
    if (!siteGroup) return;
    siteGroup.clearLayers();
    const selected = state.selected && state.selected.type === 'site' ? state.selected.id : null;
    for (const s of sites) {
      if (!isActive(s, state.year)) continue;
      const major = isMajorSite(s);
      const sel = selected === s.id;
      const standalone = !(s.culture_ids && s.culture_ids.length); // 只有遗址、没有文化归属
      const m = L.circleMarker([s.lat, s.lon], {
        pane: 'pSite', radius: major ? (sel ? 8.5 : 7.0) : (sel ? 6.2 : 4.8),
        color: sel ? '#ffd45c' : '#fff8e7', weight: sel ? 2.6 : (major ? 1.7 : 1.15),
        fillColor: major ? '#d23b2a' : '#3a2c1f', fillOpacity: 0.97, className: 'site-dot',
      });
      if (standalone) {
        // 没有归入任何已命名文化的遗址：只标遗址自己的名字，不画文化范围
        // 几个相邻的北方遗址用不同方位错开，保证名字都能看到
        const LD = { diaotonghuan: 'right', zhuannian_site: 'right', donghulin_site: 'left', nanzhuangtou_site: 'bottom', lijlagou_site: 'left', zhaojiaxuyao_site: 'right', bianbiandong_site: 'top', yinruins: 'bottom', huanbei: 'right', subutun: 'top' };
        const dir = LD[s.id] || 'top';
        const off = dir === 'right' ? [7, 0] : dir === 'left' ? [-7, 0] : dir === 'bottom' ? [0, 5] : [0, -5];
        m.bindTooltip(esc(siteLabel(s)), { permanent: true, direction: dir, offset: off, className: 'site-name-label', opacity: 1, interactive: false });
      } else {
        m.bindTooltip(esc(siteName(s)) + ' · ' + s.start_bce + '–' + s.end_bce + ' BCE', { direction: 'top', offset: [0, -4], className: 'site-label', sticky: false });
      }
      m.on('click', (e) => {
        if (e.originalEvent) L.DomEvent.stopPropagation(e.originalEvent);
        selectSite(s.id);
      });
      siteGroup.addLayer(m);
      if (standalone) {
        const tt = m.getTooltip(); const el = tt && tt.getElement();
        if (el) { el.dataset.kind = 'site'; el.dataset.site = s.id; }
      }
    }
    state.siteKey = siteLayerKey();
    requestAnimationFrame(() => requestAnimationFrame(resolveLabelCollisions));
  }

  // ------------------------------------------------------------ 时间轴
  const TICKS = [10000, 9000, 8000, 7000, 6000, 5000, 4000, 3000, 2000, 1046];
  const TICK_LABELS = { 10000: '前10000', 9000: '前9000', 8000: '前8000', 7000: '前7000', 6000: '前6000', 5000: '前5000', 4000: '前4000', 3000: '前3000', 2000: '前2000', 1046: '前1046' };

  function initTimeline() {
    const box = $('ticks');
    const mobile = isMobileLayout();
    box.innerHTML = TICKS.map(y => '<div class="tick major" data-y="' + y + '" style="top:' + pctOf(y) + '%"><span>' + (mobile ? String(y) : (isEn() ? y + ' BCE' : TICK_LABELS[y])) + '</span></div>').join('');
  }

  function updateTimelineUI() {
    const bce = state.year;
    const p = pctOf(bce);
    handle.style.top = p + '%';
    railFill.style.top = '14px';
    railFill.style.height = 'calc((100% - 28px) * ' + (p / 100) + ')';
    track.setAttribute('aria-valuenow', String(bce));
    document.querySelectorAll('.tick').forEach(el => {
      el.classList.toggle('active', Math.abs(parseInt(el.dataset.y, 10) - bce) <= 60);
    });
    $('roYear').textContent = String(bce);
    $('roPrefix').textContent = tr('公元前', '');
    $('roSuffix').textContent = tr('年', ' BCE');
    $('roBp').textContent = bpText(bce);
    $('roEra').textContent = eraOf(bce);
    document.title = tr('公元前' + bce + '年 · 洪荒纪年', bce + ' BCE · Primordial Annals');
    document.querySelectorAll('.track span').forEach(el => {});
  }

  function pointerToYear(e) {
    const rect = track.getBoundingClientRect();
    // 轨道可视段上下各留 14px 对应整条轨道
    const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    const p = y / rect.height;
    return Math.round(YEAR_TOP - p * SPAN);
  }

  function initControls() {
    let dragging = false;
    track.addEventListener('pointerdown', (e) => {
      dragging = true; stopPlay(); track.setPointerCapture(e.pointerId); setYear(pointerToYear(e)); e.preventDefault();
    });
    track.addEventListener('pointermove', (e) => { if (dragging) setYear(pointerToYear(e)); });
    track.addEventListener('pointerup', (e) => { dragging = false; try { track.releasePointerCapture(e.pointerId); } catch (_) {} });
    track.addEventListener('pointercancel', () => { dragging = false; });
    track.addEventListener('wheel', (e) => {
      e.preventDefault();
      setYear(state.year + (e.deltaY > 0 ? -1 : 1) * 50);
    }, { passive: false });

    $('btnPlay').addEventListener('click', () => { state.playing ? stopPlay() : startPlay(); });
    $('btnSpeed').addEventListener('click', () => {
      const arr = [1, 2, 4]; state.speed = arr[(arr.indexOf(state.speed) + 1) % arr.length];
      $('btnSpeed').textContent = state.speed + '×';
    });
    const infoToggle = $('btnInfoToggle');
    if (infoToggle) infoToggle.addEventListener('click', () => {
      const willOpen = !$('stage').classList.contains('panel-open');
      setInfoPanelOpen(willOpen);
      // 手机端点开面板时如果正在自动播放，先把面板内容刷新到当前年份
      if (willOpen && state.playing && !state.selected) renderOverview();
    });
    let wasWide = window.innerWidth > 900;
    window.addEventListener('resize', () => {
      const nowWide = window.innerWidth > 900;
      if (nowWide !== wasWide) {
        wasWide = nowWide;
        initTimeline();
        updateTimelineUI();
        if (!isMobileLayout()) $('stage').classList.remove('panel-open');
      }
      updateInfoToggle();
    });

    document.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') { e.preventDefault(); state.playing ? stopPlay() : startPlay(); return; }
      const step = e.shiftKey ? 100 : 10;
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); stopPlay(); setYear(state.year + step); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); stopPlay(); setYear(state.year - step); }
      else if (e.key === 'Home') { e.preventDefault(); stopPlay(); setYear(YEAR_TOP); }
      else if (e.key === 'End') { e.preventDefault(); stopPlay(); setYear(YEAR_BOTTOM); }
      else if (e.key === 'Escape') { state.selected = null; renderInfo(); refreshCultures(); refreshSites(); }
    });

    info.addEventListener('click', (e) => {
      const back = e.target.closest('[data-back]');
      if (back) { state.selected = null; renderInfo(); refreshCultures(); refreshSites(); return; }
      const c = e.target.closest('[data-culture]');
      if (c) { selectCulture(c.getAttribute('data-culture')); return; }
      const s = e.target.closest('[data-site]');
      if (s) { selectSite(s.getAttribute('data-site')); return; }
    });
    const lb = $('btnLang');
    if (lb) lb.addEventListener('click', () => setLanguage(isEn() ? 'zh' : 'en'));
  }

  let playTimer = null;
  function startPlay() {
    if (state.year <= YEAR_BOTTOM) state.year = YEAR_TOP;
    state.playing = true; $('btnPlay').textContent = tr('⏸ 暂停', '⏸ Pause');
    clearInterval(playTimer);
    playTimer = setInterval(() => {
      // 匀速走完全程约 70 秒（1×）
      const next = state.year - 1.6 * state.speed;
      if (next <= YEAR_BOTTOM) { setYear(YEAR_BOTTOM); stopPlay(); return; }
      setYear(next);
    }, 80);
  }
  function stopPlay() {
    const wasPlaying = state.playing;
    state.playing = false; clearInterval(playTimer); playTimer = null;
    const b = $('btnPlay'); if (b) b.textContent = tr('▶ 播放', '▶ Play');
    // 播放期间暂停了说明面板的其余更新；停下后一次性补齐，恢复到当前年份
    if (wasPlaying && state.ready) applyYear();
  }

  let rafPending = false;
  function setYear(val, immediate) {
    const y = Math.max(YEAR_BOTTOM, Math.min(YEAR_TOP, Math.round(val)));
    if (y === state.year && !immediate) return;
    state.year = y;
    if (immediate) {
      applyYear();
    } else if (!rafPending) {
      rafPending = true;
      requestAnimationFrame(() => { rafPending = false; applyYear(); });
    }
  }
  function applyYear() {
    updateTimelineUI();
    if (cultureLayerKey() !== state.cultureKey) refreshCultures();
    if (dynastyLayerKey() !== state.dynastyKey) refreshDynasties();
    if (siteLayerKey() !== state.siteKey) refreshSites();
    if (!state.selected) {
      if (state.playing) updateOverviewPlaying();
      else if (overviewSig() !== state.overviewSig) renderOverview();
      else updateOverviewLive();
    }
  }

  // ------------------------------------------------------------ 选择与面板
  function selectCulture(id) {
    if (!cultureById.has(id)) return;
    state.selected = { type: 'culture', id };
    if (isMobileLayout()) setInfoPanelOpen(true);
    renderInfo(); refreshCultures(); refreshSites(); refreshDynasties();
  }
  function selectDynasty(id) {
    if (!dynastyById.has(id)) return;
    state.selected = { type: 'dynasty', id };
    if (isMobileLayout()) setInfoPanelOpen(true);
    renderInfo(); refreshDynasties(); refreshCultures(); refreshSites();
  }
  function selectSite(id) {
    const s = siteById.get(id); if (!s) return;
    state.selected = { type: 'site', id };
    if (isMobileLayout()) setInfoPanelOpen(true);
    renderInfo(); refreshCultures(); refreshSites(); refreshDynasties();
    if (!map.getBounds().contains([s.lat, s.lon]) || map.getZoom() < 5) {
      map.setView([s.lat, s.lon], Math.max(map.getZoom(), 5.5), { animate: true });
    }
  }
  function currentNote(year) {
    const ed = editorialNote(year);
    if (ed) return { text: isEn() ? ed.en : ed.zh, editorial: true };
    const cands = timeline.filter(n => n.start_bce >= year && year >= n.end_bce && n.text && n.text.length > 2);
    if (!cands.length) return null;
    cands.sort((a, b) => (a.end_bce - a.start_bce) - (b.end_bce - b.start_bce) || b.start_bce - a.start_bce);
    return cands[0];
  }

  function renderInfo() {
    const sel = state.selected;
    if (!sel) return renderOverview();
    if (sel.type === 'culture') return renderCulture(cultureById.get(sel.id));
    if (sel.type === 'site') return renderSite(siteById.get(sel.id));
    if (sel.type === 'dynasty') return renderDynasty(dynastyById.get(sel.id));
  }

  function renderDynasty(d) {
    if (!d) { state.selected = null; return renderOverview(); }
    const activeNow = isActive(d, state.year);
    let html = '<button class="btn-back" type="button" data-back="1">' + tr('← 返回本年概览', '← Back to this year’s overview') + '</button>';
    html += '<div class="info-kicker">' + tr('王朝 · 第三层 · 示意范围', 'DYNASTY · LAYER 3 · SCHEMATIC EXTENT') + '</div>';
    html += '<h2 class="info-h">' + esc(dynastyName(d)) + '</h2>';
    html += '<p class="detail-range">' + esc(yearRangeText(d)) + (activeNow ? '' : ' <span class="badge red">' + tr('此年不在场', 'Not present in this year') + '</span>') + '</p>';
    html += '<p class="summary">' + esc(dynastySummary(d)) + '</p>';
    html += '<div class="sec-title">' + tr('出处与口径', 'Sources & conventions') + '</div><ul class="sources">' + sourceList(d.sources).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    html += '<p class="warn">' + tr('地图上虚线框＝王朝范围（第三层），叠加在考古学文化色块之上；它是约略示意，不是精确疆域，也不等于考古学文化的分布边界。', 'Dashed outline = dynastic sphere (Layer 3), overlaid on the archaeological-culture colours. It is a rough schematic, not an exact territory, and not a boundary of archaeological cultures.') + '</p>';
    info.innerHTML = html; info.scrollTop = 0;
  }

  function overviewData() {
    const year = state.year;
    const ac = cultures.filter(c => isActive(c, year)).sort((a, b) => b.start_bce - a.start_bce || cultureName(a).localeCompare(cultureName(b), isEn() ? 'en' : 'zh'));
    const as = sites.filter(s => isActive(s, year)).sort((a, b) => (isMajorSite(b) ? 1 : 0) - (isMajorSite(a) ? 1 : 0));
    const ad = dynasties.filter(x => isActive(x, year));
    return { ac: ac, as: as, ad: ad, note: currentNote(year) };
  }
  function overviewSig() {
    const d = overviewData();
    return d.ac.map(c => c.id).join(',') + '|' + d.as.map(s => s.id).join(',') + '|' + d.ad.map(x => x.id).join(',');
  }

  function renderOverview() {
    const year = state.year;
    const d = overviewData();
    const ac = d.ac, as = d.as, ad = d.ad, note = d.note;
    let html = '';
    html += '<div class="info-kicker">' + tr('编年 · 概览', 'CHRONOLOGY · OVERVIEW') + '</div>';
    html += '<h2 class="info-h" id="ovYear">' + tr('公元前 ' + year + ' 年', year + ' BCE') + '</h2>';
    html += '<p class="info-sub" id="ovSub">' + bpText(year) + ' · ' + eraOf(year) + '</p>';
    const noteTitle = note && note.editorial ? tr('当年图景 · 本站校正', 'The World in This Year · Editorial note') : tr('当年图景', 'The World in This Year');
    const noteSrc = note && note.editorial ? tr('按本站修订后的文化/王朝年代口径校正；原 OCR 文字见资料说明', 'Corrected to this atlas’s revised culture/dynasty chronology; original OCR text in the project notes') : tr('据资料视频画面文字整理（OCR，约数）', 'Compiled from on-screen text of reference videos (OCR; approximate)');
    html += '<div class="note-box" id="ovNoteBox" style="' + (note ? '' : 'display:none') + '"><div class="note-title" id="ovNoteTitle">' + noteTitle + '</div><p class="note-text" id="ovNote">' + esc(note ? timelineText(note) : '') + '</p><div class="note-src" id="ovNoteSrc">' + noteSrc + '</div></div>';
    if (isEn()) {
      html += '<div class="counts">Present this year: <b id="ovCountC">' + ac.length + '</b> ' + (ac.length === 1 ? 'culture' : 'cultures') + ' · <b id="ovCountS">' + as.length + '</b> ' + (as.length === 1 ? 'site' : 'sites') + '</div>';
    } else {
      html += '<div class="counts">本年在场：<b id="ovCountC">' + ac.length + '</b> 个文化 · <b id="ovCountS">' + as.length + '</b> 处遗址</div>';
    }
    html += '<div class="counts" id="ovDyn" style="' + (ad.length ? '' : 'display:none') + '">' + tr('王朝层：', 'Dynasty layer: ') + ad.map(x => '<b>' + esc(dynastyName(x)) + '</b>').join(' · ') + '</div>';
    html += '<div class="sec-title">' + tr('在场的考古学文化', 'Archaeological cultures present') + '</div>';
    if (ac.length) {
      html += '<div class="chips" id="ovChips">' + ac.map(c => '<button class="chip" type="button" data-culture="' + c.id + '"><i style="background:' + c.color + '"></i>' + esc(cultureName(c)) + '</button>').join('') + '</div>';
    } else {
      html += '<p class="summary muted" id="ovChips">' + tr('这一年还没有已命名的文化进入本图。', 'No named archaeological cultures enter the map in this year.') + '</p>';
    }
    html += '<div class="sec-title">' + tr('本年在场的重要遗址', 'Major sites present this year') + '</div>';
    if (as.length) {
      const show = as.slice(0, 14);
      html += '<ul class="site-list" id="ovSites">' + show.map(s => '<li data-site="' + s.id + '"><span class="rank-dot' + (isMajorSite(s) ? ' major' : '') + '"></span><span class="sl-name">' + esc(siteName(s)) + '</span><span class="sl-meta">' + esc(siteProvince(s)) + '</span></li>').join('') + '</ul>';
      if (as.length > show.length) html += '<p class="warn" id="ovMore">' + tr('另有 ' + (as.length - show.length) + ' 处遗址在本年在场，可在地图上点选。', (as.length - show.length) + ' more sites are present this year — click them on the map.') + '</p>';
    } else {
      html += '<p class="summary muted" id="ovSites">' + tr('这一年暂无收录的在场遗址。', 'No recorded sites are present in this year.') + '</p>';
    }
    html += '<p class="warn">' + tr('一期整理：年代为约数；色块范围为示意性复原，不是测绘边界；点击色块或圆点查看详情。可在右侧时间轴拖动、滚轮微调，或按空格播放。', 'Phase 1 data: dates are approximate; coloured extents are schematic reconstructions, not surveyed boundaries. Click a colour area or a dot for details. Drag the timeline at right, scroll to fine-tune, or press Space to play.') + '</p>';
    info.innerHTML = html;
    info.scrollTop = 0;
    state.overviewSig = overviewSig();
  }

  // 播放/拖动时只改文字，不重建按钮和列表，避免鼠标小手（cursor）频闪
  // 播放期间连“当年图景”的长短文字也不刷新：它会让下方按钮/清单上下跳动，鼠标在手形和箭头间频闪。
  // 这里只改年份和副标题两行，其余内容等暂停或播放结束时由 stopPlay -> applyYear 一次性补齐。
  function updateOverviewPlaying() {
    const yEl = document.getElementById('ovYear'), sEl = document.getElementById('ovSub');
    if (!yEl || !sEl) return;
    const year = state.year;
    yEl.textContent = tr('公元前 ' + year + ' 年', year + ' BCE');
    sEl.textContent = bpText(year) + ' · ' + eraOf(year);
  }
  function updateOverviewLive() {
    if (!document.getElementById('ovYear')) { renderOverview(); return; }
    const year = state.year;
    document.getElementById('ovYear').textContent = tr('公元前 ' + year + ' 年', year + ' BCE');
    document.getElementById('ovSub').textContent = bpText(year) + ' · ' + eraOf(year);
    const ovd = document.getElementById('ovDyn');
    if (ovd) { const ad = dynasties.filter(x => isActive(x, year)); ovd.style.display = ad.length ? '' : 'none'; ovd.innerHTML = tr('王朝层：', 'Dynasty layer: ') + ad.map(x => '<b>' + esc(dynastyName(x)) + '</b>').join(' · '); }
    const note = currentNote(year);
    const box = document.getElementById('ovNoteBox');
    box.style.display = note ? '' : 'none';
    if (note) {
      document.getElementById('ovNote').textContent = timelineText(note);
      const nt = document.getElementById('ovNoteTitle'), ns = document.getElementById('ovNoteSrc');
      if (nt) nt.textContent = note.editorial ? tr('当年图景 · 本站校正', 'The World in This Year · Editorial note') : tr('当年图景', 'The World in This Year');
      if (ns) ns.textContent = note.editorial ? tr('按本站修订后的文化/王朝年代口径校正；原 OCR 文字见资料说明', 'Corrected to this atlas’s revised culture/dynasty chronology; original OCR text in the project notes') : tr('据资料视频画面文字整理（OCR，约数）', 'Compiled from on-screen text of reference videos (OCR; approximate)');
    }
  }

  function refsHtml(item) {
    if (!item || !item.refs || !item.refs.length) return '';
    if (isEn()) {
      return '<div class="sec-title">Wikipedia references</div><ul class="sources refs">' + item.refs.map(r =>
        '<li><a href="' + r.url + '" target="_blank" rel="noopener">View source on Wikipedia ↗</a></li>').join('') + '</ul>';
    }
    return '<div class="sec-title">维基百科对照</div><ul class="sources refs">' + item.refs.map(r =>
      '<li><a href="' + r.url + '" target="_blank" rel="noopener">' + esc(r.title) + '</a>' +
      (r.snippet ? '<div class="ref-snippet">' + esc(r.snippet) + '</div>' : '') + '</li>').join('') + '</ul>';
  }

  function renderCulture(c) {
    if (!c) { state.selected = null; return renderOverview(); }
    const activeNow = isActive(c, state.year);
    const siteList = (c.site_ids || []).map(id => siteById.get(id)).filter(Boolean);
    let html = '<button class="btn-back" type="button" data-back="1">' + tr('← 返回本年概览', '← Back to this year’s overview') + '</button>';
    html += '<div class="info-kicker">' + tr('考古学文化 · ', 'ARCHAEOLOGICAL CULTURE · ') + esc(cultureRegion(c)) + '</div>';
    html += '<div class="detail-head"><span class="detail-swatch" style="background:' + c.color + '"></span><div><h2 class="info-h">' + esc(cultureName(c)) + '</h2></div></div>';
    html += '<p class="detail-range">' + yearRangeText(c) + (activeNow ? '' : ' <span class="badge red">' + tr('此年不在场', 'Not present in this year') + '</span>') + '</p>';
    html += '<p class="summary">' + esc(cultureSummary(c)) + '</p>';
    html += '<dl class="kv"><dt>' + tr('分期', 'Period') + '</dt><dd>' + esc(culturePeriod(c)) + '</dd><dt>' + tr('区域', 'Region') + '</dt><dd>' + esc(cultureRegion(c)) + '</dd><dt>' + tr('置信度', 'Confidence') + '</dt><dd>' + esc(cultureConfidence(c)) + '</dd></dl>';
    html += '<div class="sec-title">' + tr('代表遗址 · ', 'Representative sites · ') + siteList.length + '</div>';
    if (siteList.length) {
      html += '<ul class="site-list">' + siteList.map(s => '<li data-site="' + s.id + '"><span class="rank-dot' + (isMajorSite(s) ? ' major' : '') + '"></span><span class="sl-name">' + esc(siteName(s)) + '</span><span class="sl-meta">' + s.start_bce + '–' + s.end_bce + '</span></li>').join('') + '</ul>';
    } else {
      html += '<p class="summary muted">' + tr('该文化暂未录入代表遗址。', 'No representative sites are recorded for this culture yet.') + '</p>';
    }
    html += '<div class="sec-title">' + tr('出处与口径', 'Sources & conventions') + '</div><ul class="sources">' + sourceList(c.sources).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    html += refsHtml(c);
    if (c.range_source === 'geodoi_density') {
      html += '<p class="warn">' + tr('范围为密度网格提取的示意范围：据 GEODATA 2025《新石器时代中国北方人类活动数据集》0.5° 遗址密度网格（阈值提取 + 外扩内收平滑），不是精确边界。' + (c.range_note || ''), 'Schematic extent, not a precise boundary: derived from the 0.5° site-density grid of the GEODATA 2025 dataset “Human Activity in Northern China during the Neolithic” (threshold extraction plus outwards/inwards smoothing).') + '</p>';
    } else {
      html += '<p class="warn">' + tr('范围为示意性多边形，由区域范围概括生成；年代取通行分期的约数。维基百科仅作对照线索，具体年代仍以公开文献与考古报告为准。后续会按资料图件与文献逐条校正、细分阶段。', 'The extent is a schematic polygon generalised from the region; dates are conventional approximations. Wikipedia is used only as a cross-check; published literature and excavation reports remain authoritative for specific dates. Details will be corrected and sub-phased against maps and literature.') + '</p>';
    }
    info.innerHTML = html;
    info.scrollTop = 0;
  }

  function renderSite(s) {
    if (!s) { state.selected = null; return renderOverview(); }
    const activeNow = isActive(s, state.year);
    const cs = (s.culture_ids || []).map(id => cultureById.get(id)).filter(Boolean);
    let html = '<button class="btn-back" type="button" data-back="1">' + tr('← 返回本年概览', '← Back to this year’s overview') + '</button>';
    html += '<div class="info-kicker">' + tr('遗址 · ', 'SITE · ') + esc(siteProvince(s)) + '</div>';
    html += '<div class="site-detail"><h2 class="info-h">' + esc(siteName(s)) + '</h2></div>';
    html += '<p class="detail-range">' + tr('使用年代 ', 'Used dates: ') + yearRangeText(s) + (activeNow ? '' : ' <span class="badge red">' + tr('此年不在场', 'Not present in this year') + '</span>') + '</p>';
    html += '<p class="summary">' + esc(siteNote(s)) + '</p>';
    const lateShangSite = ['yinruins', 'huanbei', 'subutun'].includes(s.id);
    const cultureCell = cs.length
      ? cs.map(c => '<button class="chip" type="button" data-culture="' + c.id + '" style="margin:1px 2px"><i style="background:' + c.color + '"></i>' + esc(cultureName(c)) + '</button>').join('')
      : (lateShangSite ? '<span class="badge">' + tr('未列入文化层（晚商王朝遗址）', 'Not in the culture layer (Late Shang dynastic site)') + '</span>' : '<span class="badge">' + tr('未归入已命名文化（仅遗址点）', 'Not assigned to a named culture (site point only)') + '</span>');
    html += '<dl class="kv"><dt>' + tr('级别', 'Status') + '</dt><dd><span class="badge ' + (isMajorSite(s) ? 'red' : '') + '">' + esc(siteLevel(s)) + '</span></dd><dt>' + tr('省区', 'Modern location') + '</dt><dd>' + esc(siteProvince(s)) + '</dd><dt>' + tr('所属文化', 'Culture') + '</dt><dd>' + cultureCell + '</dd></dl>';
    if (!cs.length) {
      if (lateShangSite) {
        html += '<p class="warn">' + tr('此遗址属于商代晚期（王朝层“晚商”，约前1350—前1046年），不列入考古学文化色块。按“两条线”原则，晚商是王朝分期，图上只把它标为遗址点并常显该遗址名。', 'This is a late Shang site (Late Shang dynastic layer, c. 1350–1046 BCE) and is not placed inside an archaeological-culture colour area. Under the two-track rule, Late Shang is a dynastic period, so the site is shown only as a labelled site point.') + '</p>';
      } else {
        html += '<p class="warn">' + tr('此遗址在公开资料中以“遗址/遗存”相称，尚未被命名为独立的考古学文化。按“两条线”原则：遗址永远是一个点，这里只标它的遗址名，不给它画文化范围；它也不属于任何已命名的文化色块。', 'In the published literature this site is known only as a “site/remains” and has not been designated as a separate archaeological culture. Under the two-track rule, a site is always a point: only its own site name is labelled here, no cultural range is drawn for it, and it does not belong to any named cultural colour area.') + '</p>';
      }
    }
    html += '<p class="coord">' + tr('坐标（WGS84 约位）：东经 ' + s.lon + '° · 北纬 ' + s.lat + '°', 'Coordinates (approx., WGS84): ' + Math.abs(s.lon).toFixed(2) + '°E · ' + s.lat.toFixed(2) + '°N') + '</p>';
    html += '<div class="sec-title">' + tr('出处与口径', 'Sources & conventions') + '</div><ul class="sources">' + sourceList(s.sources).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    html += refsHtml(s);
    html += '<p class="warn">' + tr('坐标为约位，供时空示意；后期将按文物地图集等逐条校核。', 'Coordinates are approximate and intended for spatiotemporal illustration; they will be checked individually against the Cultural Relics Atlas and other sources in a later phase.') + '</p>';
    info.innerHTML = html;
    info.scrollTop = 0;
  }

  // ------------------------------------------------------------ 语言切换
  function applyStaticLanguage() {
    const ui = EN.ui || {};
    document.documentElement.lang = isEn() ? 'en' : 'zh-CN';
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const k = el.dataset.i18n;
      if (el.dataset.zh === undefined) el.dataset.zh = el.textContent;
      el.textContent = isEn() && ui[k] != null ? ui[k] : el.dataset.zh;
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(el => {
      const k = el.dataset.i18nAria;
      if (el.dataset.zhAria === undefined) el.dataset.zhAria = el.getAttribute('aria-label') || '';
      el.setAttribute('aria-label', isEn() && ui[k] != null ? ui[k] : el.dataset.zhAria);
    });
    const lb = $('btnLang');
    if (lb) {
      lb.textContent = isEn() ? 'ZH' : 'EN';
      lb.title = isEn() ? 'Switch to Chinese' : 'Switch to English';
      lb.setAttribute('aria-label', lb.title);
    }
    const bv = $('btnVol'); if (bv) bv.title = tr('调整背景音乐音量', 'Adjust background music volume');
    const vs = $('volSlider'); if (vs) vs.setAttribute('aria-label', tr('背景音乐音量', 'Background music volume'));
    const bp = $('btnPlay'); if (bp) { bp.setAttribute('aria-label', tr('播放年代演进', 'Play the timeline')); bp.textContent = state.playing ? tr('⏸ 暂停', '⏸ Pause') : tr('▶ 播放', '▶ Play'); }
    const bs = $('btnSpeed'); if (bs) bs.setAttribute('aria-label', tr('播放速度', 'Playback speed'));
    const trk = $('track'); if (trk) trk.setAttribute('aria-label', tr('年代滑块，顶端公元前10000年，底端公元前1046年', 'Timeline slider: 10000 BCE at the top, 1046 BCE at the bottom'));
    const tl = $('timeline'); if (tl) tl.setAttribute('aria-label', tr('年代时间轴', 'Timeline'));
    const md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', tr('中国史前至商亡的交互式考古地图：拖动年代滑块，看考古学文化范围与重要遗址随年代出现、变迁与消失。', 'An interactive archaeological atlas of prehistoric China to the fall of Shang: drag the timeline to watch archaeological cultures and major sites appear, change and disappear through time.'));
    updateInfoToggle();
  }
  function setLanguage(l) {
    currentLang = l === 'en' ? 'en' : 'zh';
    applyStaticLanguage();
    initTimeline();
    updateTimelineUI();
    refreshCultures(); refreshSites(); refreshDynasties();
    updateMusicButton();
    $('btnPlay').textContent = state.playing ? tr('⏸ 暂停', '⏸ Pause') : tr('▶ 播放', '▶ Play');
    renderInfo();
    renderOverviewSafe();
    try {
      const u = new URL(location.href);
      if (isEn()) u.searchParams.set('lang', 'en'); else u.searchParams.delete('lang');
      history.replaceState(null, '', u);
    } catch (_) {}
  }
  function renderOverviewSafe() { if (!state.selected) renderOverview(); }

  // ------------------------------------------------------------ 背景音乐（两首随机轮换 + 开关 + 音量）
  const BGM_TRACKS = [
    { src: 'audio/bgm/moongate.mp3', title: 'Moongate · Tsorthan Grove' },
    { src: 'audio/bgm/a_great_stirring.mp3', title: 'A Great Stirring · Elyvilon' },
  ];
  let bgm = null, musicEnabled = true, musicVolume = 0.35, musicCurrent = -1, musicLast = -1, musicBag = [];

  function updateMusicButton() {
    const b = $('btnMusic'); if (!b) return;
    b.classList.toggle('on', musicEnabled);
    b.textContent = musicEnabled ? tr('♪ 背景乐 · 开', '♪ Music · On') : tr('♪ 背景乐 · 关', '♪ Music · Off');
    b.setAttribute('aria-pressed', musicEnabled ? 'true' : 'false');
    let t;
    if (!musicEnabled) t = tr('背景音乐已关闭（点击开启）', 'Music is off (click to turn on)');
    else if (musicCurrent < 0 || (bgm && bgm.paused)) t = tr('背景音乐已开启（浏览器阻止自动出声时，点此按钮或页面任意处即开始播放）', 'Music is on (if the browser blocks sound, click here or anywhere on the page to start)');
    else t = tr('正在播放：' + BGM_TRACKS[musicCurrent].title + '（点击暂停）', 'Now playing: ' + BGM_TRACKS[musicCurrent].title + ' (click to pause)');
    b.title = t + tr('｜两首随机轮换：Moongate（Tsorthan Grove, CC0）、A Great Stirring（Elyvilon, CC BY 4.0）', ' | Two tracks, shuffled: Moongate (Tsorthan Grove, CC0), A Great Stirring (Elyvilon, CC BY 4.0)');
  }
  function playNextTrack() {
    if (!bgm) return;
    if (!musicBag.length) {
      // 每轮把两首洗牌；保证新一轮第一首不是上一首，两首轮流且起点随机
      let order = Math.random() < 0.5 ? [0, 1] : [1, 0];
      if (musicLast !== -1 && order[0] === musicLast) order.reverse();
      musicBag = order;
    }
    let idx = musicBag.shift();
    if (idx === musicLast && musicBag.length) { const alt = musicBag.shift(); musicBag.unshift(idx); idx = alt; }
    musicCurrent = idx; musicLast = idx;
    bgm.src = BGM_TRACKS[idx].src;
    bgm.load();
    bgm.volume = musicVolume;
    const pr = bgm.play();
    if (pr && pr.catch) pr.catch(() => {});
    updateMusicButton();
  }
  function ensureMusicPlaying() {
    if (!musicEnabled || !bgm) return;
    if (musicCurrent < 0 || !bgm.getAttribute('src')) { playNextTrack(); return; }
    if (bgm.paused) { const pr = bgm.play(); if (pr && pr.catch) pr.catch(() => {}); }
    updateMusicButton();
  }
  function initMusic() {
    bgm = $('bgm'); if (!bgm) return;
    bgm.volume = musicVolume;
    bgm.addEventListener('ended', playNextTrack);
    $('btnMusic').addEventListener('click', () => {
      if (musicEnabled && bgm && bgm.paused) { ensureMusicPlaying(); updateMusicButton(); return; }
      musicEnabled = !musicEnabled;
      if (musicEnabled) ensureMusicPlaying(); else if (bgm) bgm.pause();
      updateMusicButton();
    });
    $('btnVol').addEventListener('click', (e) => {
      e.stopPropagation();
      const pop = $('volPop'); if (!pop) return;
      const willOpen = pop.hidden;
      pop.hidden = !willOpen;
      $('btnVol').setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });
    $('volSlider').addEventListener('input', (e) => {
      const v = Math.max(0, Math.min(100, Number(e.target.value)));
      musicVolume = v / 100;
      if (bgm) bgm.volume = musicVolume;
      $('volText').textContent = v + '%';
      updateMusicButton();
    });
    document.addEventListener('click', (e) => {
      const pop = $('volPop');
      if (pop && !pop.hidden && !e.target.closest('.vol-wrap')) { pop.hidden = true; $('btnVol').setAttribute('aria-expanded', 'false'); }
    });
    // 背景乐默认开启。浏览器禁止无交互自动出声：任何非音乐按钮的点击/按键/拖动都让它开始；点音乐按钮本身由 click 处理（见上）
    const onGesture = (e) => {
      const t = e && e.target;
      if (t && t.closest && t.closest('#btnMusic')) return;
      if (musicEnabled) ensureMusicPlaying();
    };
    document.addEventListener('pointerdown', onGesture, true);
    document.addEventListener('keydown', onGesture, true);
    updateMusicButton();
    // 若浏览器允许自动播放，一打开就有声；被阻止则等第一次用户手势
    ensureMusicPlaying();
    updateMusicButton();
  }

  // ------------------------------------------------------------ 启动
  loadAll().catch(err => {
    console.error(err);
    $('boot').textContent = tr('加载失败：' + err.message + '（请用本地静态服务器打开，不要直接双击文件）', 'Failed to load: ' + err.message + ' (serve the folder over a local HTTP server; do not open the file directly)');
    $('boot').style.letterSpacing = 'normal';
  });
})();
