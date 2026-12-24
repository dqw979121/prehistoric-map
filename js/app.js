/* 洪荒纪年 · 前端逻辑（Leaflet + 原生 JS，无构建步骤） */
(function () {
  'use strict';
  const YEAR_TOP = 10000;   // 滑块顶端：公元前10000年
  const YEAR_BOTTOM = 1046; // 滑块底端：公元前1046年
  const SPAN = YEAR_TOP - YEAR_BOTTOM;

  const state = { year: 3000, playing: false, speed: 1, selected: null, ready: false };
  let cultures = [], sites = [], timeline = [], geo = null, cultureById = new Map(), siteById = new Map();
  let map, cultureGroup, siteGroup;
  const basemapLayers = [];

  const $ = (id) => document.getElementById(id);
  const info = $('info');
  const track = $('track');
  const handle = $('handle');
  const railFill = $('railFill');

  // --------------------------------------------------------------- 工具
  function isActive(item, year) { return item.start_bce >= year && year >= item.end_bce; }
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

  // ------------------------------------------------------------ 加载数据
  async function loadAll() {
    const [c, s, t, g, land, rivers, lakes, provinces] = await Promise.all([
      fetch('data/cultures.json').then(r => r.json()),
      fetch('data/sites.json').then(r => r.json()),
      fetch('data/timeline.json').then(r => r.json()),
      fetch('data/culture_phases.geojson').then(r => r.json()),
      fetch('basemap/land.geojson').then(r => r.json()),
      fetch('basemap/rivers.geojson').then(r => r.json()),
      fetch('basemap/lakes.geojson').then(r => r.json()),
      fetch('basemap/provinces.geojson').then(r => r.json()),
    ]);
    cultures = c; sites = s; timeline = t.items || t; geo = g;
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
    ['pLand:210', 'pProvince:230', 'pWater:250', 'pCulture:320', 'pSite:430'].forEach(pair => {
      const [name, z] = pair.split(':');
      const p = map.createPane(name); p.style.zIndex = z;
    });
    const styleLand = { stroke: true, color: '#b9a985', weight: 0.9, opacity: 0.9, fillColor: '#f4eedb', fillOpacity: 1 };
    L.geoJSON(land, { pane: 'pLand', interactive: false, style: styleLand }).addTo(map);
    L.geoJSON(lakes, { pane: 'pWater', interactive: false, style: { stroke: true, color: '#a9c6d2', weight: 0.5, fillColor: '#c9dce0', fillOpacity: 1, opacity: 0.8 } }).addTo(map);
    L.geoJSON(rivers, { pane: 'pWater', interactive: false, style: { stroke: true, color: '#7fa9bb', weight: 0.75, opacity: 0.62, fill: false } }).addTo(map);
    L.geoJSON(provinces, { pane: 'pProvince', interactive: false, style: { stroke: true, color: '#b6a580', weight: 0.75, opacity: 0.55, dashArray: '3 4', fill: false } }).addTo(map);

    cultureGroup = L.layerGroup().addTo(map);
    siteGroup = L.layerGroup().addTo(map);

    const isWide = window.innerWidth > 900;
    map.fitBounds([[17.5, 74], [50.5, 135.5]], {
      paddingTopLeft: [28, 26],
      paddingBottomRight: isWide ? [396, 26] : [18, Math.round(window.innerHeight * 0.42)],
      animate: false,
    });
    map.on('click', () => {
      if (state.selected) { state.selected = null; renderInfo(); refreshCultures(); }
    });
    map.on('zoomend', () => { if (state.ready) refreshCultures(); });
  }

  // 文化标注的避让：同名标注挤在一起时，保留面积较大的文化，小的先隐去，可在右侧清单里找到
  function labelWeight(id) { return (state.labelArea && state.labelArea.get(id)) || 0; }
  function resolveLabelCollisions() {
    const els = Array.from(document.querySelectorAll('.culture-label'));
    if (!els.length) return;
    const sorted = els.slice().sort((a, b) => labelWeight(b.dataset.culture) - labelWeight(a.dataset.culture));
    const kept = [];
    for (const el of sorted) {
      el.style.visibility = 'visible';
      const r = el.getBoundingClientRect();
      const pad = 4;
      let hit = false;
      for (const k of kept) {
        if (!(r.right + pad < k.left || r.left - pad > k.right || r.bottom + pad < k.top || r.top - pad > k.bottom)) { hit = true; break; }
      }
      if (hit) el.style.visibility = 'hidden'; else kept.push(r);
    }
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
          stroke: true, color: shade(c.color, -0.32), weight: isSel ? 2.6 : 1.15,
          opacity: isSel ? 1 : 0.8, fillColor: c.color, fillOpacity: isSel ? 0.7 : 0.5,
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
        l.on('mouseover', () => { if (selected !== c.id) l.setStyle({ fillOpacity: 0.66, weight: 1.9 }); });
        l.on('mouseout', () => { if (selected !== c.id) l.setStyle({ fillOpacity: 0.5, weight: 1.15 }); });
      });
      cultureGroup.addLayer(layer);
      layer.eachLayer(l => {
        const tt = l.getTooltip(); const el = tt && tt.getElement();
        if (el) el.dataset.culture = c.id;
      });
    }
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
      const m = L.circleMarker([s.lat, s.lon], {
        pane: 'pSite', radius: major ? (sel ? 6.5 : 5.2) : (sel ? 5 : 3.9),
        color: sel ? '#f7d68d' : '#f8f2e3', weight: sel ? 2.2 : 1.1,
        fillColor: major ? '#8a2f1f' : '#3a2c1f', fillOpacity: 0.92, className: 'site-dot',
      });
      m.bindTooltip(esc(s.name) + ' · ' + s.start_bce + '–' + s.end_bce + ' BCE', { direction: 'top', offset: [0, -4], className: 'site-label', sticky: false });
      m.on('click', (e) => {
        if (e.originalEvent) L.DomEvent.stopPropagation(e.originalEvent);
        selectSite(s.id);
      });
      siteGroup.addLayer(m);
    }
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
    $('btnAbout').addEventListener('click', () => { state.selected = { type: 'about' }; renderInfo(); refreshCultures(); });
    $('btnQuiz').addEventListener('click', () => { startQuiz(); });

    document.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') { e.preventDefault(); state.playing ? stopPlay() : startPlay(); return; }
      const step = e.shiftKey ? 100 : 10;
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); stopPlay(); setYear(state.year + step); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); stopPlay(); setYear(state.year - step); }
      else if (e.key === 'Home') { e.preventDefault(); stopPlay(); setYear(YEAR_TOP); }
      else if (e.key === 'End') { e.preventDefault(); stopPlay(); setYear(YEAR_BOTTOM); }
      else if (e.key === 'Escape') { state.quiz = null; state.selected = null; renderInfo(); refreshCultures(); refreshSites(); }
    });

    info.addEventListener('click', (e) => {
      const qx = e.target.closest('[data-quiz-exit]');
      if (qx) { state.quiz = null; state.selected = null; renderInfo(); refreshCultures(); refreshSites(); return; }
      const qr = e.target.closest('[data-quiz-restart]');
      if (qr) { startQuiz(); return; }
      const qo = e.target.closest('[data-quiz-opt]');
      if (qo) {
        const qz = state.quiz; if (!qz || qz.answered) return;
        const i = parseInt(qo.getAttribute('data-quiz-opt'), 10); const q = qz.questions[qz.idx];
        qz.picked = i; qz.answered = true;
        const ok = q.options[i] === q.correct;
        if (ok) qz.score++;
        if (!qz.results) qz.results = [];
        qz.results[qz.idx] = ok;
        renderQuiz(); return;
      }
      const qn = e.target.closest('[data-quiz-next]');
      if (qn) { const qz = state.quiz; if (!qz) return; qz.idx++; qz.answered = false; qz.picked = -1; renderQuiz(); return; }
      const ql = e.target.closest('[data-quiz-link]');
      if (ql) {
        const typ = ql.getAttribute('data-quiz-link'); const id = ql.getAttribute('data-quiz-id');
        const yy = parseInt(ql.getAttribute('data-quiz-year'), 10);
        if (Number.isFinite(yy)) setYear(yy);
        if (typ === 'culture') selectCulture(id); else selectSite(id);
        return;
      }
      const back = e.target.closest('[data-back]');
      if (back) { state.quiz = null; state.selected = null; renderInfo(); refreshCultures(); refreshSites(); return; }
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
    refreshCultures();
    refreshSites();
    if (!state.selected) renderInfo();
  }

  // ------------------------------------------------------------ 选择与面板
  function selectCulture(id) {
    if (!cultureById.has(id)) return;
    state.selected = { type: 'culture', id };
    renderInfo(); refreshCultures(); refreshSites();
  }
  function selectSite(id) {
    const s = siteById.get(id); if (!s) return;
    state.selected = { type: 'site', id };
    renderInfo(); refreshCultures(); refreshSites();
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
    if (sel.type === 'about') return renderAbout();
    if (sel.type === 'quiz') return renderQuiz();
  }

  function renderOverview() {
    const year = state.year;
    const ac = cultures.filter(c => isActive(c, year)).sort((a, b) => b.start_bce - a.start_bce || a.name.localeCompare(b.name, 'zh'));
    const as = sites.filter(s => isActive(s, year)).sort((a, b) => (isMajorSite(b) ? 1 : 0) - (isMajorSite(a) ? 1 : 0));
    const note = currentNote(year);
    let html = '';
    html += '<div class="info-kicker">编年 · 概览</div>';
    html += '<h2 class="info-h">公元前 ' + year + ' 年</h2>';
    html += '<p class="info-sub">' + bpText(year) + ' · ' + eraOf(year) + '</p>';
    if (note) {
      html += '<div class="note-box"><div class="note-title">当年图景</div><p class="note-text">' + esc(note.text) + '</p><div class="note-src">据资料视频画面文字整理（OCR，约数）</div></div>';
    }
    html += '<div class="counts">本年在场：<b>' + ac.length + '</b> 个文化 · <b>' + as.length + '</b> 处遗址</div>';
    html += '<div class="sec-title">在场的考古学文化</div>';
    if (ac.length) {
      html += '<div class="chips">' + ac.map(c => '<button class="chip" type="button" data-culture="' + c.id + '"><i style="background:' + c.color + '"></i>' + esc(c.name) + '</button>').join('') + '</div>';
    } else {
      html += '<p class="summary muted">这一年还没有已命名的文化进入本图。</p>';
    }
    html += '<div class="sec-title">本年在场的重要遗址</div>';
    if (as.length) {
      const show = as.slice(0, 14);
      html += '<ul class="site-list">' + show.map(s => '<li data-site="' + s.id + '"><span class="rank-dot' + (isMajorSite(s) ? ' major' : '') + '"></span><span class="sl-name">' + esc(s.name) + '</span><span class="sl-meta">' + esc(s.province) + '</span></li>').join('') + '</ul>';
      if (as.length > show.length) html += '<p class="warn">另有 ' + (as.length - show.length) + ' 处遗址在本年在场，可在地图上点选。</p>';
    } else {
      html += '<p class="summary muted">这一年暂无收录的在场遗址。</p>';
    }
    html += '<p class="warn">一期整理：年代为约数；色块范围为示意性复原，不是测绘边界；点击色块或圆点查看详情。可在左侧时间轴拖动、滚轮微调，或按空格播放。</p>';
    info.innerHTML = html;
    info.scrollTop = 0;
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
    html += '<dl class="kv"><dt>级别</dt><dd><span class="badge ' + (isMajorSite(s) ? 'red' : '') + '">' + esc(s.level) + '</span></dd><dt>省区</dt><dd>' + esc(s.province) + '</dd><dt>所属文化</dt><dd>' + cs.map(c => '<button class="chip" type="button" data-culture="' + c.id + '" style="margin:1px 2px"><i style="background:' + c.color + '"></i>' + esc(c.name) + '</button>').join('') + '</dd></dl>';
    html += '<p class="coord">坐标（WGS84 约位）：东经 ' + s.lon + '° · 北纬 ' + s.lat + '°</p>';
    html += '<div class="sec-title">出处与口径</div><ul class="sources">' + (s.sources || []).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    html += refsHtml(s);
    html += '<p class="warn">坐标为约位，供时空示意；后期将按文物地图集等逐条校核。</p>';
    info.innerHTML = html;
    info.scrollTop = 0;
  }

  // ------------------------------------------------------------ 答题闯关
  function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function rangeTextOf(c) { return '约公元前 ' + c.start_bce + ' — 前 ' + c.end_bce + ' 年'; }

  function qYear() {
    const pool = [9600, 9000, 8200, 7500, 7000, 6500, 6000, 5500, 5000, 4700, 4500, 4200, 4000, 3800, 3500, 3300, 3000, 2800, 2600, 2500, 2300, 2100, 2000, 1800, 1700, 1600, 1500, 1400, 1300, 1200, 1100, 1046];
    const year = pick(pool);
    const active = cultures.filter(c => isActive(c, year));
    const inactive = cultures.filter(c => !isActive(c, year));
    if (!active.length || inactive.length < 3) return qYear();
    const correct = pick(active);
    const distract = shuffle(inactive).slice(0, 3);
    const options = shuffle([correct].concat(distract)).map(c => c.name);
    return {
      kind: 'year', stem: '公元前 ' + year + ' 年，下列哪个文化正在场？', options: options, correct: correct.name,
      explain: correct.name + ' 的年代约为公元前 ' + correct.start_bce + ' — 前 ' + correct.end_bce + ' 年，覆盖公元前 ' + year + ' 年；其余选项在该年尚未出现或已结束。',
      linkCulture: correct.id, linkYear: year,
    };
  }

  function qSiteProv() {
    const cands = sites.filter(s => s.province && s.province.length >= 2);
    const s = pick(cands);
    const others = Array.from(new Set(sites.map(x => x.province))).filter(p => p !== s.province);
    const options = shuffle([s.province].concat(shuffle(others).slice(0, 3)));
    return {
      kind: 'prov', stem: '遗址「' + s.name + '」位于今天的哪个地方？', options: options, correct: s.province,
      explain: s.name + '：' + (s.note || '') + ' 所属文化：' + (s.culture_names || []).join('、') + '。',
      linkSite: s.id, linkYear: Math.round((s.start_bce + s.end_bce) / 2),
    };
  }

  function qSiteCulture() {
    const cands = sites.filter(s => (s.culture_names || []).length === 1);
    const s = pick(cands);
    const correct = s.culture_names[0];
    const others = cultures.map(c => c.name).filter(n => n !== correct);
    const options = shuffle([correct].concat(shuffle(others).slice(0, 3)));
    return {
      kind: 'culture', stem: '遗址「' + s.name + '」属于下列哪个文化？', options: options, correct: correct,
      explain: s.name + '：' + (s.note || '') + ' 使用年代约公元前 ' + s.start_bce + ' — 前 ' + s.end_bce + ' 年。',
      linkSite: s.id, linkYear: Math.round((s.start_bce + s.end_bce) / 2),
    };
  }

  function qCultureRange() {
    const c = pick(cultures);
    const correct = rangeTextOf(c);
    const others = Array.from(new Set(cultures.map(rangeTextOf))).filter(x => x !== correct);
    const options = shuffle([correct].concat(shuffle(others).slice(0, 3)));
    return {
      kind: 'range', stem: '「' + c.name + '」的年代范围约为？', options: options, correct: correct,
      explain: c.name + '：' + c.summary + ' 分期：' + c.period + '。',
      linkCulture: c.id, linkYear: Math.round((c.start_bce + c.end_bce) / 2),
    };
  }

  function startQuiz() {
    stopPlay();
    state.quiz = { questions: [qYear(), qSiteProv(), qSiteCulture(), qCultureRange(), qYear()], idx: 0, score: 0, answered: false, picked: -1, results: [] };
    state.selected = { type: 'quiz' };
    renderInfo(); refreshCultures(); refreshSites();
  }

  function renderQuiz() {
    const qz = state.quiz;
    if (!qz) { state.selected = null; return renderOverview(); }
    const total = qz.questions.length;
    if (qz.idx >= total) {
      const pct = qz.score / total;
      const rank = pct === 1 ? '编年通 · 五题全中' : pct >= 0.8 ? '探源者 · 只差一步' : pct >= 0.6 ? '初识门径 · 渐入佳境' : '刚刚启程 · 再看一眼地图';
      let h = '<div class="info-kicker">答题闯关 · 成绩</div>';
      h += '<h2 class="info-h">本局结束</h2>';
      h += '<div class="q-result-score">' + qz.score + ' / ' + total + '</div>';
      h += '<p class="q-result-rank">' + rank + '</p>';
      h += '<p class="summary">题目都从这幅图的编年与文化、遗址数据里出。答错的题可以回到时间轴上找到那一年，点开看看。</p>';
      h += '<div class="q-actions"><button class="btn-primary" type="button" data-quiz-restart="1">再来一局</button><button class="btn-back" type="button" data-quiz-exit="1" style="padding-top:8px">← 返回本年概览</button></div>';
      info.innerHTML = h; info.scrollTop = 0; return;
    }
    const q = qz.questions[qz.idx];
    let h = '<div class="info-kicker">答题闯关 · 第 ' + (qz.idx + 1) + ' / ' + total + ' 题</div>';
    h += '<div class="q-prog">';
    for (let i = 0; i < total; i++) {
      let cls = 'q-dot';
      if (i < qz.idx) cls += state.quiz.results && state.quiz.results[i] ? ' done' : ' bad';
      else if (i === qz.idx) cls += ' now';
      h += '<span class="' + cls + '"></span>';
    }
    h += '</div>';
    h += '<h2 class="q-stem">' + esc(q.stem) + '</h2>';
    h += '<div class="qopts">';
    const letters = ['A', 'B', 'C', 'D'];
    q.options.forEach((opt, i) => {
      let cls = 'qopt';
      if (qz.answered) {
        if (opt === q.correct) cls += ' correct';
        else if (i === qz.picked) cls += ' wrong';
      }
      h += '<button class="' + cls + '" type="button" data-quiz-opt="' + i + '"' + (qz.answered ? ' disabled' : '') + '><span class="qn">' + letters[i] + '</span>' + esc(opt) + '</button>';
    });
    h += '</div>';
    if (qz.answered) {
      const ok = q.options[qz.picked] === q.correct;
      h += '<div class="q-feedback ' + (ok ? 'ok' : 'no') + '"><b>' + (ok ? '答对了。' : '答错了，正确答案是：' + esc(q.correct) + '。') + '</b><br>' + esc(q.explain) + '</div>';
      h += '<div class="q-actions">';
      h += '<button class="btn-primary" type="button" data-quiz-next="1">' + (qz.idx + 1 >= total ? '查看成绩' : '下一题') + '</button>';
      if (q.linkCulture) h += '<button class="btn-ghost" type="button" data-quiz-link="culture" data-quiz-id="' + q.linkCulture + '" data-quiz-year="' + (q.linkYear || state.year) + '">在地图上看看</button>';
      if (q.linkSite) h += '<button class="btn-ghost" type="button" data-quiz-link="site" data-quiz-id="' + q.linkSite + '" data-quiz-year="' + (q.linkYear || state.year) + '">在地图上看看</button>';
      h += '</div>';
    }
    h += '<div class="q-actions" style="margin-top:16px"><button class="btn-back" type="button" data-quiz-exit="1" style="padding-top:8px">← 退出闯关</button></div>';
    info.innerHTML = h; info.scrollTop = 0;
  }

  function renderAbout() {
    let html = '<button class="btn-back" type="button" data-back="1">← 返回本年概览</button>';
    html += '<div class="info-kicker">数据说明 · 一期</div><h2 class="info-h">关于这幅图</h2>';
    html += '<p class="summary">本图把中国史前至商亡（公元前10000—前1046）的考古学文化分布与重要遗址放在同一条年代轴上：色块是文化的示意分布范围，圆点是遗址。拖动左侧竖向时间轴，二者按各自年代出现、变迁、消失。</p>';
    html += '<div class="sec-title">本期收录</div><ul class="sources"><li>考古学文化 ' + cultures.length + ' 个；遗址 ' + sites.length + ' 处。</li><li>年代口径：公元前（BCE）约数，取通行分期；公元前1046年按武王克商、商亡周立的通行定年截断。</li><li>文化范围：9 个北方主要文化（仰韶、大汶口、马家窑、红山、兴隆洼、赵宝沟、小河沿、裴李岗、北辛）依据 GEODATA 2025《新石器时代中国北方人类活动数据集》的 0.5° 遗址密度网格提取；其余为区域概括的示意多边形。均不是测绘边界。</li></ul>';
    html += '<div class="sec-title">底图</div><ul class="sources"><li>海陆轮廓/河湖：Natural Earth（公有领域）。</li><li>现代省级边界：DataV GeoAtlas（阿里云）；仅作定位参照，不表示历史疆界。</li><li>界面与配色为本项目自制，未使用视频画面。</li></ul>';
    html += '<div class="sec-title">区系范围数据</div><ul class="sources"><li>刘欣睿、张学珍、郑景云《新石器时代中国北方人类活动数据集》(2025)，DOI:10.3974/geodb.2025.05.01.V1，全球变化科学研究数据出版系统。据《中国文物地图集》13185 处遗址给出 12 个文化的 0.5° 密度网格；本图用其中 9 个文化提取范围多边形（阈值 + 平滑）。</li></ul>';
    html += '<div class="sec-title">年代与编年札记</div><ul class="sources"><li>“当年图景”文字由资料视频《中国历代疆域变化 第十五版 上古三代合集》画面 OCR 整理，已做少量校正，仍有识别误差，仅供参考。</li><li>文化与遗址年代综合通行考古分期；与公开文献有冲突时以文献为准。详情页已附中文维基百科对照条目（部分条目暂无对应页），更权威的逐条引注与图形校正为后续工作。</li></ul>';
    html += '<div class="sec-title">操作</div><ul class="sources"><li>拖动左侧轨道 / 滚轮：选年；← →：十年一档（Shift 为百年）；空格：播放/暂停；Esc：取消选择。</li><li>点击文化色块或遗址圆点：看详情；链接带 ?year= 可直接定位到某年。</li><li>右上角「答题闯关」：每局 5 题，从站内数据随机出题，答完有解析，可跳回地图对应年份查看。</li></ul>';
    info.innerHTML = html;
    info.scrollTop = 0;
  }

  // ------------------------------------------------------------ 启动
  loadAll().catch(err => {
    console.error(err);
    $('boot').textContent = '加载失败：' + err.message + '（请用本地静态服务器打开，不要直接双击文件）';
    $('boot').style.letterSpacing = 'normal';
  });
})();
