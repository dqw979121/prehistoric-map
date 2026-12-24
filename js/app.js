/* 洪荒纪年 · 前端逻辑（Leaflet + 原生 JS，无构建步骤） */
(function () {
  'use strict';
  const YEAR_TOP = 10000;   // 滑块顶端：公元前10000年
  const YEAR_BOTTOM = 1046; // 滑块底端：公元前1046年
  const SPAN = YEAR_TOP - YEAR_BOTTOM;

  const state = { year: 3000, playing: false, speed: 1, selected: null, ready: false, cultureKey: null, siteKey: null, dynastyKey: null, overviewSig: null };
  let cultures = [], sites = [], timeline = [], geo = null, cultureById = new Map(), siteById = new Map();
  let dynasties = [], dynastyGeo = null, dynastyById = new Map();
  let map, cultureGroup, siteGroup, dynastyGroup;
  const basemapLayers = [];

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
    if (bp >= 10000) return '距今约 ' + (bp / 10000).toFixed(1) + ' 万年';
    return '距今约 ' + Math.round(bp / 100) * 100 + ' 年';
  }
  function eraOf(bce) {
    if (bce > 7000) return '新石器时代早期至中期过渡';
    if (bce > 5000) return '新石器时代中期';
    if (bce >= 3000) return '新石器时代晚期';
    if (bce >= 2000) return '铜石并用时代';
    return '青铜时代 · 夏商';
  }
  function yearRangeText(c) {
    const a = c.start_bce, b = c.end_bce;
    return '约公元前 ' + a + ' — 前 ' + b + ' 年';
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
    const [c, s, t, g, dy, dg, land, rivers, lakes, provinces] = await Promise.all([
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
    ]);
    cultures = c; sites = s; timeline = t.items || t; geo = g; dynasties = dy; dynastyGeo = dg;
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
    const params = new URLSearchParams(location.search);
    const y = parseInt(params.get('year'), 10);
    state.year = (Number.isFinite(y) && y >= YEAR_BOTTOM && y <= YEAR_TOP) ? y : 3000;
    state.ready = true;
    $('boot').classList.add('hide');
    setYear(state.year, true);
    var pc = params.get('culture'), ps = params.get('site');
    if (pc && cultureById.has(pc)) state.selected = { type: 'culture', id: pc };
    else if (ps && siteById.has(ps)) state.selected = { type: 'site', id: ps };
    if (state.selected) { renderInfo(); refreshCultures(); refreshSites(); }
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
      paddingTopLeft: [28, 26],
      paddingBottomRight: isWide ? [396, 26] : [18, Math.round(window.innerHeight * 0.42)],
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
          l.bindTooltip(esc(d.label || d.name), { permanent: true, direction: 'center', offset: doff, className: 'dynasty-label', opacity: 1, interactive: false });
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
          l.bindTooltip(esc(shortLabel(c.name)), {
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
        m.bindTooltip(esc(shortSiteLabel(s.name)), { permanent: true, direction: dir, offset: off, className: 'site-name-label', opacity: 1, interactive: false });
      } else {
        m.bindTooltip(esc(s.name) + ' · ' + s.start_bce + '–' + s.end_bce + ' BCE', { direction: 'top', offset: [0, -4], className: 'site-label', sticky: false });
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
    box.innerHTML = TICKS.map(y => '<div class="tick major" data-y="' + y + '" style="top:' + pctOf(y) + '%"><span>' + TICK_LABELS[y] + '</span></div>').join('');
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
    $('roBp').textContent = bpText(bce);
    $('roEra').textContent = eraOf(bce);
    document.title = '公元前' + bce + '年 · 洪荒纪年';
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
  }

  let playTimer = null;
  function startPlay() {
    if (state.year <= YEAR_BOTTOM) state.year = YEAR_TOP;
    state.playing = true; $('btnPlay').textContent = '⏸ 暂停';
    clearInterval(playTimer);
    playTimer = setInterval(() => {
      // 匀速走完全程约 70 秒（1×）
      const next = state.year - 1.6 * state.speed;
      if (next <= YEAR_BOTTOM) { setYear(YEAR_BOTTOM); stopPlay(); return; }
      setYear(next);
    }, 80);
  }
  function stopPlay() {
    state.playing = false; clearInterval(playTimer); playTimer = null;
    const b = $('btnPlay'); if (b) b.textContent = '▶ 播放';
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
    try {
      const u = new URL(location.href); u.searchParams.set('year', String(y)); history.replaceState(null, '', u);
    } catch (_) {}
  }
  function applyYear() {
    updateTimelineUI();
    if (cultureLayerKey() !== state.cultureKey) refreshCultures();
    if (dynastyLayerKey() !== state.dynastyKey) refreshDynasties();
    if (siteLayerKey() !== state.siteKey) refreshSites();
    if (!state.selected) {
      if (overviewSig() !== state.overviewSig) renderOverview();
      else updateOverviewLive();
    }
  }

  // ------------------------------------------------------------ 选择与面板
  function selectCulture(id) {
    if (!cultureById.has(id)) return;
    state.selected = { type: 'culture', id };
    renderInfo(); refreshCultures(); refreshSites(); refreshDynasties();
  }
  function selectDynasty(id) {
    if (!dynastyById.has(id)) return;
    state.selected = { type: 'dynasty', id };
    renderInfo(); refreshDynasties(); refreshCultures(); refreshSites();
  }
  function selectSite(id) {
    const s = siteById.get(id); if (!s) return;
    state.selected = { type: 'site', id };
    renderInfo(); refreshCultures(); refreshSites(); refreshDynasties();
    if (!map.getBounds().contains([s.lat, s.lon]) || map.getZoom() < 5) {
      map.setView([s.lat, s.lon], Math.max(map.getZoom(), 5.5), { animate: true });
    }
  }
  function currentNote(year) {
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
    let html = '<button class="btn-back" type="button" data-back="1">← 返回本年概览</button>';
    html += '<div class="info-kicker">王朝 · 第三层 · 示意范围</div>';
    html += '<h2 class="info-h">' + esc(d.name) + '</h2>';
    html += '<p class="detail-range">' + esc(yearRangeText(d)) + (activeNow ? '' : ' <span class="badge red">此年不在场</span>') + '</p>';
    html += '<p class="summary">' + esc(d.summary) + '</p>';
    html += '<div class="sec-title">出处与口径</div><ul class="sources">' + (d.sources || []).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    html += '<p class="warn">地图上虚线框＝王朝范围（第三层），叠加在考古学文化色块之上；它是约略示意，不是精确疆域，也不等于考古学文化的分布边界。</p>';
    info.innerHTML = html; info.scrollTop = 0;
  }

  function overviewData() {
    const year = state.year;
    const ac = cultures.filter(c => isActive(c, year)).sort((a, b) => b.start_bce - a.start_bce || a.name.localeCompare(b.name, 'zh'));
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
    html += '<div class="info-kicker">编年 · 概览</div>';
    html += '<h2 class="info-h" id="ovYear">公元前 ' + year + ' 年</h2>';
    html += '<p class="info-sub" id="ovSub">' + bpText(year) + ' · ' + eraOf(year) + '</p>';
    html += '<div class="note-box" id="ovNoteBox" style="' + (note ? '' : 'display:none') + '"><div class="note-title">当年图景</div><p class="note-text" id="ovNote">' + esc(note ? note.text : '') + '</p><div class="note-src">据资料视频画面文字整理（OCR，约数）</div></div>';
    html += '<div class="counts">本年在场：<b id="ovCountC">' + ac.length + '</b> 个文化 · <b id="ovCountS">' + as.length + '</b> 处遗址</div>';
    html += '<div class="counts" id="ovDyn" style="' + (ad.length ? '' : 'display:none') + '">王朝层：' + ad.map(x => '<b>' + esc(x.name) + '</b>').join(' · ') + '</div>';
    html += '<div class="sec-title">在场的考古学文化</div>';
    if (ac.length) {
      html += '<div class="chips" id="ovChips">' + ac.map(c => '<button class="chip" type="button" data-culture="' + c.id + '"><i style="background:' + c.color + '"></i>' + esc(c.name) + '</button>').join('') + '</div>';
    } else {
      html += '<p class="summary muted" id="ovChips">这一年还没有已命名的文化进入本图。</p>';
    }
    html += '<div class="sec-title">本年在场的重要遗址</div>';
    if (as.length) {
      const show = as.slice(0, 14);
      html += '<ul class="site-list" id="ovSites">' + show.map(s => '<li data-site="' + s.id + '"><span class="rank-dot' + (isMajorSite(s) ? ' major' : '') + '"></span><span class="sl-name">' + esc(s.name) + '</span><span class="sl-meta">' + esc(s.province) + '</span></li>').join('') + '</ul>';
      if (as.length > show.length) html += '<p class="warn" id="ovMore">另有 ' + (as.length - show.length) + ' 处遗址在本年在场，可在地图上点选。</p>';
    } else {
      html += '<p class="summary muted" id="ovSites">这一年暂无收录的在场遗址。</p>';
    }
    html += '<p class="warn">一期整理：年代为约数；色块范围为示意性复原，不是测绘边界；点击色块或圆点查看详情。可在右侧时间轴拖动、滚轮微调，或按空格播放。</p>';
    info.innerHTML = html;
    info.scrollTop = 0;
    state.overviewSig = overviewSig();
  }

  // 播放/拖动时只改文字，不重建按钮和列表，避免鼠标小手（cursor）频闪
  function updateOverviewLive() {
    if (!document.getElementById('ovYear')) { renderOverview(); return; }
    const year = state.year;
    document.getElementById('ovYear').textContent = '公元前 ' + year + ' 年';
    document.getElementById('ovSub').textContent = bpText(year) + ' · ' + eraOf(year);
    const ovd = document.getElementById('ovDyn');
    if (ovd) { const ad = dynasties.filter(x => isActive(x, year)); ovd.style.display = ad.length ? '' : 'none'; ovd.innerHTML = '王朝层：' + ad.map(x => '<b>' + esc(x.name) + '</b>').join(' · '); }
    const note = currentNote(year);
    const box = document.getElementById('ovNoteBox');
    box.style.display = note ? '' : 'none';
    if (note) document.getElementById('ovNote').textContent = note.text;
  }

  function refsHtml(item) {
    if (!item || !item.refs || !item.refs.length) return '';
    return '<div class="sec-title">维基百科对照</div><ul class="sources refs">' + item.refs.map(r =>
      '<li><a href="' + r.url + '" target="_blank" rel="noopener">' + esc(r.title) + '</a>' +
      (r.snippet ? '<div class="ref-snippet">' + esc(r.snippet) + '</div>' : '') + '</li>').join('') + '</ul>';
  }

  function renderCulture(c) {
    if (!c) { state.selected = null; return renderOverview(); }
    const activeNow = isActive(c, state.year);
    const siteList = (c.site_ids || []).map(id => siteById.get(id)).filter(Boolean);
    let html = '<button class="btn-back" type="button" data-back="1">← 返回本年概览</button>';
    html += '<div class="info-kicker">考古学文化 · ' + esc(c.region) + '</div>';
    html += '<div class="detail-head"><span class="detail-swatch" style="background:' + c.color + '"></span><div><h2 class="info-h">' + esc(c.name) + '</h2></div></div>';
    html += '<p class="detail-range">' + yearRangeText(c) + (activeNow ? '' : ' <span class="badge red">此年不在场</span>') + '</p>';
    html += '<p class="summary">' + esc(c.summary) + '</p>';
    html += '<dl class="kv"><dt>分期</dt><dd>' + esc(c.period) + '</dd><dt>区域</dt><dd>' + esc(c.region) + '</dd><dt>置信度</dt><dd>' + esc(c.confidence) + '</dd></dl>';
    html += '<div class="sec-title">代表遗址 · ' + siteList.length + '</div>';
    if (siteList.length) {
      html += '<ul class="site-list">' + siteList.map(s => '<li data-site="' + s.id + '"><span class="rank-dot' + (isMajorSite(s) ? ' major' : '') + '"></span><span class="sl-name">' + esc(s.name) + '</span><span class="sl-meta">' + s.start_bce + '–' + s.end_bce + '</span></li>').join('') + '</ul>';
    } else {
      html += '<p class="summary muted">该文化暂未录入代表遗址。</p>';
    }
    html += '<div class="sec-title">出处与口径</div><ul class="sources">' + (c.sources || []).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    html += refsHtml(c);
    if (c.range_source === 'geodoi_density') {
      html += '<p class="warn">范围为密度网格提取的示意范围：据 GEODATA 2025《新石器时代中国北方人类活动数据集》0.5° 遗址密度网格（阈值提取 + 外扩内收平滑），不是精确边界。' + esc(c.range_note || '') + '</p>';
    } else {
      html += '<p class="warn">范围为示意性多边形，由区域范围概括生成；年代取通行分期的约数。维基百科仅作对照线索，具体年代仍以公开文献与考古报告为准。后续会按资料图件与文献逐条校正、细分阶段。</p>';
    }
    info.innerHTML = html;
    info.scrollTop = 0;
  }

  function renderSite(s) {
    if (!s) { state.selected = null; return renderOverview(); }
    const activeNow = isActive(s, state.year);
    const cs = (s.culture_ids || []).map(id => cultureById.get(id)).filter(Boolean);
    let html = '<button class="btn-back" type="button" data-back="1">← 返回本年概览</button>';
    html += '<div class="info-kicker">遗址 · ' + esc(s.province) + '</div>';
    html += '<div class="site-detail"><h2 class="info-h">' + esc(s.name) + '</h2></div>';
    html += '<p class="detail-range">使用年代 ' + yearRangeText(s) + (activeNow ? '' : ' <span class="badge red">此年不在场</span>') + '</p>';
    html += '<p class="summary">' + esc(s.note) + '</p>';
    const cultureCell = cs.length
      ? cs.map(c => '<button class="chip" type="button" data-culture="' + c.id + '" style="margin:1px 2px"><i style="background:' + c.color + '"></i>' + esc(c.name) + '</button>').join('')
      : '<span class="badge">未归入已命名文化（仅遗址点）</span>';
    html += '<dl class="kv"><dt>级别</dt><dd><span class="badge ' + (isMajorSite(s) ? 'red' : '') + '">' + esc(s.level) + '</span></dd><dt>省区</dt><dd>' + esc(s.province) + '</dd><dt>所属文化</dt><dd>' + cultureCell + '</dd></dl>';
    if (!cs.length) {
      html += '<p class="warn">此遗址在公开资料中以“遗址/遗存”相称，尚未被命名为独立的考古学文化。按“两条线”原则：遗址永远是一个点，这里只标它的遗址名，不给它画文化范围；它也不属于任何已命名的文化色块。</p>';
    }
    html += '<p class="coord">坐标（WGS84 约位）：东经 ' + s.lon + '° · 北纬 ' + s.lat + '°</p>';
    html += '<div class="sec-title">出处与口径</div><ul class="sources">' + (s.sources || []).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    html += refsHtml(s);
    html += '<p class="warn">坐标为约位，供时空示意；后期将按文物地图集等逐条校核。</p>';
    info.innerHTML = html;
    info.scrollTop = 0;
  }

  // ------------------------------------------------------------ 背景音乐（两首随机轮换 + 开关 + 音量）
  const BGM_TRACKS = [
    { src: 'audio/bgm/moongate.mp3', title: 'Moongate · Tsorthan Grove' },
    { src: 'audio/bgm/a_great_stirring.mp3', title: 'A Great Stirring · Elyvilon' },
  ];
  let bgm = null, musicEnabled = true, musicVolume = 0.35, musicCurrent = -1, musicLast = -1, musicBag = [];

  function updateMusicButton() {
    const b = $('btnMusic'); if (!b) return;
    b.classList.toggle('on', musicEnabled);
    b.textContent = musicEnabled ? '♪ 背景乐 · 开' : '♪ 背景乐 · 关';
    b.setAttribute('aria-pressed', musicEnabled ? 'true' : 'false');
    let t;
    if (!musicEnabled) t = '背景音乐已关闭（点击开启）';
    else if (musicCurrent < 0 || (bgm && bgm.paused)) t = '背景音乐已开启（浏览器阻止自动出声时，点此按钮或页面任意处即开始播放）';
    else t = '正在播放：' + BGM_TRACKS[musicCurrent].title + '（点击暂停）';
    b.title = t + '｜两首随机轮换：Moongate（Tsorthan Grove, CC0）、A Great Stirring（Elyvilon, CC BY 4.0）';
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
    $('boot').textContent = '加载失败：' + err.message + '（请用本地静态服务器打开，不要直接双击文件）';
    $('boot').style.letterSpacing = 'normal';
  });
})();
