# Primordial Annals · A Spatiotemporal Atlas of Prehistoric Chinese Archaeology (Phase 1)

**Live site:** <https://honghuang.cc/>  
**Current release:** V1.0.0 · [GitHub Releases](https://github.com/dqw979121/prehistoric-map/releases)  
**Repository:** <https://github.com/dqw979121/prehistoric-map>

A pure static, offline-capable interactive atlas. It places the distribution of archaeological cultures and important sites in China from the end of the last glacial period to the fall of Shang (**10000 BCE – 1046 BCE**) on one **vertical chronology slider**. Coloured areas represent archaeological cultures (polygons); dots represent sites (points). Drag the slider and both appear, change and disappear according to their own dates.

> **Phase 1 scope:** establish the main content and a usable release first, with data collected layer by layer and corrected over time. **Dates, coordinates and ranges shown now are approximate; Phase 2 will add item-by-item literature citations and refine range polygons.**

## 1. At a glance

- **Live:** <https://honghuang.cc/> (custom domain on GitHub Pages).
- **Run locally:** `http://127.0.0.1:8000/` only; this address is not public.
- **No backend, no build step at runtime:** Leaflet + vanilla JavaScript + local JSON/GeoJSON.
- **Bilingual:** Chinese is the default; the top-right `EN` / `ZH` button switches the whole interface and data labels.
- **Version:** the current page shows `V1.0.0` beside the title. Version bumps are explicit maintainer decisions, not automatic.

## 2. Run locally

Requires system Python 3; no third-party Python packages are needed for viewing.

From the project folder:

```powershell
cd E:\prehistoric\prehistoric-map
python -X utf8 -m http.server 8000 --bind 127.0.0.1
```

Then open <http://127.0.0.1:8000/>.

Alternatively, double-click `start-local.bat` in the project root. It opens the browser automatically if the local server is already running; otherwise it starts the server, waits two seconds and opens the page. Keep its console window open while testing — closing it stops the local server.

Browsers refuse to `fetch` local JSON from `file://`, so opening `index.html` directly without a running server gives a `Failed to fetch` message. When the local server is running, opening `index.html` automatically redirects to `http://127.0.0.1:8000/`.

### Controls

- Vertical slider: top = 10000 BCE (about 12,000 years BP); bottom = 1046 BCE (fall of Shang / founding of Western Zhou).
- On opening the page, playback starts automatically from the top year (10000 BCE) unless a year is explicitly supplied in the URL. Press `▶ / ⏸` to pause or resume.
- Drag the slider or use the mouse wheel to change the year. `←` / `→` step by ten years; hold `Shift` for a century step. `Space` toggles playback; `Esc` clears a selection.
- Click a coloured area or dot, or an item in the right-hand overview, to open its details.
- Deep links: `?year=3000`, `?year=3000&culture=yangshao`, `?year=2700&site=erlitou_site`, and `?lang=en`.
- Mobile: the timeline is a compact 62 px strip on the right; the overview panel is collapsed by default. Tap `▲ Overview` above the audio buttons to open it, and `▼ Hide` to close it. The legend sits above the toggle and is covered when the panel opens.

## 3. Features

- Vertical chronology slider with drag, wheel, keyboard and playback controls (1× / 2× / 4× speed).
- Readout shows the year in BCE, approximate years BP, and the current period.
- **Cultures:** translucent coloured areas with collision-avoiding labels; hover highlights; clicking opens dates, period, region, summary, representative sites and confidence. The detail panel no longer includes a separate “Sources & conventions” block or bottom caveat paragraphs.
- **Sites:** dots (major capitals / type sites use larger cinnabar dots, others smaller); clicking opens dates, modern province, status, associated cultures, approximate coordinates and notes.
- **Overview panel:** “The World in This Year” (OCR-derived notes), archaeological cultures present, and major sites present.
- **Dynasty layer (third layer):** dashed outlines and labels for Xia, early–middle Shang and late Shang; clicking a dynasty opens its details. This layer is separate from the culture polygons.
- **Responsive layout:** desktop has a fixed right-hand information panel; mobile prioritises the map with a narrower timeline and a collapsible bottom sheet. During playback the panel only updates the year and subtitle so buttons and lists do not jump under the pointer; the rest of the panel catches up when playback pauses or ends.
- **Bilingual UI:** everything switches between Chinese and English through `data/i18n_en.json`; in English mode the toggle shows `ZH`, and no Chinese interface text should remain except that button.
- **Pure static and offline-capable:** Leaflet and all data/audio assets are local; there are no external requests at runtime.

## 4. Phase 1 data scale

- **66 archaeological cultures** — see [culture list](docs/%E6%96%87%E5%8C%96%E6%B8%85%E5%8D%95.md)
- **134 sites** — see [site list](docs/%E9%81%97%E5%9D%80%E6%B8%85%E5%8D%95.md)
- **77 range polygon features** in `data/culture_phases.geojson`: nine major northern cultures (Yangshao, Dawenkou, Majiayao, Hongshan, Xinglongwa, Zhaobaogou, Xiaoheyan, Peiligang, Beixin) use 0.5° site-density grids extracted from the GEODATA 2025 dataset (threshold plus smoothing); the rest are generalised schematic regional polygons.
- **Chronological coverage:** 10000 BCE – 1046 BCE; `data/timeline.json` contains 79 chronology notes transcribed from reference-video OCR.
- **Dynasty layer:** 3 schematic dynasty features in `data/dynasty_ranges.geojson`.

### Data files

| File | Content |
|---|---|
| `data/cultures.json` | Culture metadata: start/end dates (BCE), period, region, colour, summary, sites, sources, confidence |
| `data/sites.json` | Sites: approximate WGS84 coordinates, dates in use, modern province, status, cultures, notes |
| `data/culture_phases.geojson` | Schematic culture-range polygons (GeoJSON, EPSG:4326) |
| `data/dynasties.json` | Dynasty metadata for Xia and Shang phases |
| `data/dynasty_ranges.geojson` | Schematic dynasty outlines |
| `data/timeline.json` | Chronology notes (OCR-derived; awaiting correction) |
| `data/meta.json` | Title, year range and counts |
| `data/i18n_en.json` | English translations for UI, cultures, sites, dynasties, timeline notes and vocabularies |

## 5. Repository layout

```text
prehistoric-map\
  index.html            page entry
  start-local.bat       local preview launcher
  css\style.css         custom visual style
  js\app.js             application logic (Leaflet + vanilla JS)
  data\                 data and lists read by the page
  basemap\              local basemap: land / lakes / rivers / provinces + Leaflet
  basemap\src\          downloaded original basemap data (not published)
  docs\                 sources and conventions, culture/site lists, review notes
  tools\                build, frame-extraction, OCR and test scripts
  build\                intermediate outputs (frames, OCR, screenshots, references; not published)
  dist\                 generated minimal runtime bundle for GitHub Pages
```

Only `dist\` is uploaded as the GitHub Pages artifact by `.github/workflows/pages.yml`; the repository itself is public.

## 6. Basemap and visual design

- **Basemap:** Natural Earth 1:10m land boundaries, rivers and lakes (public domain), plus DataV GeoAtlas provincial boundaries (Alibaba Cloud; used only as a locator reference), with our own colours and typography.
- **Visual language:** dark-green bamboo-slip-like vertical timeline, rice-paper information panels and cinnabar accents, designed for this project.
- The reference folders and videos supplied by the maintainer were used only for content and chronological checking. **No video screenshots or footage are used as map backgrounds, artwork or the product itself**; culture polygons and site points are redrawn as vectors.

## 7. Sources, conventions and known limitations (Phase 1 — please read)

1. **Ranges remain schematic.** Nine major northern cultures use 0.5° site-density grids derived from the GEODATA 2025 dataset *Human Activity in Northern China during the Neolithic* (threshold density > 0.1; sparse cultures relaxed to > 0; outward growth and inward smoothing). These are data-driven distribution ranges, but they are still derived from a coarse 0.5° grid plus smoothing, not precise boundaries. Other cultures remain placeholder schematic ellipse unions and will be corrected against reference maps, images and specialist atlases in Phase 2.
2. **Dates are approximate.** Conventional archaeological periodisations are used; published dates differ between sources. Where reference videos or images conflict with published literature, public scholarship takes precedence. The range ends at 1046 BCE, the conventional date for the fall of Shang and founding of Western Zhou.
3. **Shangshan culture start date (corrected 2026-12-24).** The slider top remains 10000 BCE (about 12,000 BP). Shangshan is dated by published measurements to about 11,400–8,600 BP (roughly 9450–6650 BCE; rounded here to **9500–6650 BCE**). Therefore the very top, 10000 BCE, **no longer shows Shangshan**; it appears from about 9500 BCE. At 10000 BCE the earliest remains present are Xiangrendong–Diaotonghuan and Zengpiyan. The earlier arrangement that stretched Shangshan back to 10000 BCE contradicted the dating and was corrected.
4. **Site dates** usually inherit their culture’s date range (union when several cultures apply); a few use independent published dates. All are approximate. Coordinates are approximate decimal degrees; errors may reach several to tens of kilometres.
5. **Layout is schematic.** Cultures switch on and off at timeline nodes rather than being interpolated year by year; named cultures are not subdivided by type or phase at this stage (for example, Yangshao is shown as one whole).
6. **“The World in This Year” text** comes from OCR of reference-video captions. Some common misrecognitions have been repaired, but OCR errors remain; it is a reading aid, not an authoritative transcription.
7. **Phase 1 includes major sites only** (type sites, capitals, nationally protected sites, major discoveries and similar), not every known site. Later phases will expand coverage systematically.

More detailed conventions are in `docs/%E6%95%B0%E6%8D%AE%E6%9D%A5%E6%BA%90%E4%B8%8E%E5%8F%A3%E5%BE%84.md`.

### Jiahu, Peiligang and Cishan (checked 2026-12-24)

- **“Years BP” is not the same as BCE:** archaeological BP uses 1950 as its baseline, so BP is approximately BCE + 1950.
- **Jiahu** (Wuyang, Henan; Peiligang-period site): the National Cultural Heritage Administration, Guangming Daily and other sources give **about 9000–7500 BP**, i.e. roughly **7050–5550 BCE** (not 8000 BCE and not 18000 BCE). Jiahu’s dates were corrected to 7050–5550 BCE; Peiligang culture is about 7050–5050 BCE (roughly 9000–7000 BP).
- **Cishan culture** (Wu’an, Hebei) has always been in the dataset (culture id `cishan`, the Cishan site); radiocarbon dates are roughly **8000–7600 BP**, i.e. about **6050–5600 BCE**. It is roughly two millennia later than Shangshan and is not placed at the 10000 BCE top; drag the slider to 6000 BCE to see it. See section 10 of `docs/%E6%95%B0%E6%8D%AE%E6%9D%A5%E6%BA%90%E4%B8%8E%E5%8F%A3%E5%BE%84.md`.

### Xiaonanshan site and culture (added 2026-12-24)

- **Xiaonanshan site:** southeast of Raohe Town, Raohe County, Shuangyashan, Heilongjiang, on the left bank of the Wusuli (Ussuri) River, approximately **134°01′16″ E, 46°47′13″ N**. The **Xiaonanshan culture** (about 9200–8600 BP, roughly 7250–6650 BCE), named after the site’s second-phase remains, has yielded more than 200 jade objects including slit rings, rings, tubes, beads and ornaments — one of the earliest known jade assemblages in China and among the earliest evidence of systematic jade use in East Asia. The culture and site were added. The site also contains first-phase pottery remains of roughly 17,000–13,000 BP, but the current interface shows only the second-phase jade-culture interval. See section 11 of `docs/%E6%95%B0%E6%8D%AE%E6%9D%A5%E6%BA%90%E4%B8%8E%E5%8F%A3%E5%BE%84.md`.

### Do sites fall inside their own culture’s range? (checked 2026-12-24)

The previous version had seven sites outside their own culture’s schematic area: Laoguantai, Beifudi, Sibatan, Panlongcheng, Subutun, Yinjiacheng and Huangniangniangtai. Several sites also had dates misaligned with their culture’s interval. These were corrected item by item: Laoguantai culture is now centred on the Wei River in the Guanzhong region (including Laoguantai, Dadiwan and Beishouling); Beifudi site is assigned to the newly named Beifudi Phase I culture rather than Cishan; other boundaries were aligned with site dates. “Laoguantai culture (including Dadiwan Phase I)” was renamed “Laoguantai culture”, with the alternative name noted in its summary, to avoid implying that Dadiwan is a separate culture polygon. Result: **128/128 sites lie within their assigned culture’s range**, with no floating points inside the mapped area. See `docs/%E4%B8%80%E8%87%B4%E6%80%A7%E6%A0%B8%E5%AF%B9.md`.

### Early northern sites (2026-12-24; corrected under the “two tracks” principle)

Six early northern transitional/Neolithic sites were added as **sites only** — not as cultures with their own areas:

- **Zhaojiaxuyao** (Linzi, Zibo, Shandong; about 11,000–15,000 BP, roughly 13050–9050 BCE);
- **Donghulin** (Mentougou, Beijing; about 11,000–9000 BP, roughly 9050–7050 BCE);
- **Nanzhuangtou** (Xushui, Baoding, Hebei; about 10,500–9700 BP, roughly 8550–7750 BCE);
- **Lijiagou** (Xinmi, Henan; about 10,500–8600 BP, roughly 8550–6650 BCE);
- **Zhuannian** (Huairou, Beijing; radiocarbon about 9200–9800 BP, calibrated around 10,000 BP; roughly 8050–7050 BCE);
- **Bianbiandong** (Yiyuan, Zibo, Shandong; about 9000–10,000 BP, roughly 8050–7050 BCE).

Xiaonanshan culture/site (Heilongjiang; second-phase jade interval about 7250–6650 BCE) was also added. After these additions: at 10000 BCE, Zhaojiaxuyao is present; at 9000 BCE, Donghulin; at 8500 BCE, Donghulin, Nanzhuangtou and Lijiagou; at 8000 BCE, Donghulin, Zhuannian, Nanzhuangtou, Lijiagou and Bianbiandong. Current totals: **66 cultures, 134 sites, 77 culture-range features**.

### Two-track principle: sites are sites, cultures are cultures (revised 2026-12-24)

- **Site track:** a site is always a point, large or small, labelled beside the point. Sites not assigned to a named culture (**12** in this dataset: Xiangrendong, Diaotonghuan, Zengpiyan, Donghulin, Zhuannian, Nanzhuangtou, Lijiagou, Bianbiandong, Zhaojiaxuyao, Yinxu, Huanbei Shang City, Subutun) **only carry their own site name and never get a culture polygon**. Their details show “Not assigned to a named culture (site point only)”.
- **Culture track:** only archaeological cultures with a named basis in the discipline receive range polygons. Sites belonging to a culture fall inside its coloured area. Culture ranges remain schematic (ellipses or density grids), not surveyed boundaries.
- Eight entities previously treated as cultures were stripped of that status and kept only as sites: “Xiangrendong–Diaotonghuan remains”, “Zengpiyan remains”, “Donghulin remains”, “Zhuannian remains”, “Nanzhuangtou remains”, “Lijiagou remains”, “Bianbiandong remains”, “Zhaojiaxuyao remains”. “Zengpiyan” is normally called a site in public sources and has no established “Zengpiyan culture”; the Xiaonanshan and Beifudi Phase I names are retained because they have literature support.
- See `docs/%E4%B8%A4%E6%9D%A1%E7%BA%BF_%E9%81%97%E5%9D%80%E4%B8%8E%E6%96%87%E5%8C%96.md`.

### Third layer: dynasty ranges (Xia–Shang) and related corrections (2026-12-24)

- **Dynasty layer added:** data in `data/dynasties.json` and `data/dynasty_ranges.geojson`. Dashed outlines and dynasty labels overlay culture areas and can be clicked.
  - **Xia:** about 2070–1600 BCE (Xia–Shang–Zhou Chronology Project dates); range enlarged to cover western Henan, southern Shanxi and central Henan as its core, including Wangwan III, Xinzhai, Erlitou and Dongxiafeng; it borders Shijiahe culture to the south and Yueshi to the east, slightly overlaps southern Xiazhuang culture to the northeast, and excludes the Linfen Basin around Taosi (and does not enclose Taosi site).
  - **Shang (early–middle):** about 1600–1350 BCE; one continuous large ellipse including both Erligang culture and Panlongcheng culture, roughly 108.8–118.8°E and 29.0–39.0°N: from central Hebei and the southern Yan Mountains in the north, into eastern Guanzhong in the west (including Xi’an), to western Shandong and Jinan in the east (not the Shandong Peninsula), and including Panlongcheng in the south.
  - **Shang (late):** about 1350–1046 BCE; extends the earlier late-Shang range slightly northwards; it does not reach the Shandong Peninsula.
  - The equation of Erlitou culture with Xia culture remains debated; the dynasty layer is a chronological/sphere-of-influence schematic, not an archaeological culture distribution, and its outlines are schematic.
- **Erlitou and Erligang no longer overlap:** Erlitou culture is about 1750–1600 BCE; Erligang is 1600–1350 BCE. Boundaries use half-open intervals: at 1601 BCE Xia and Erlitou are shown; from 1600 BCE Xia disappears, Shang appears, and Erlitou and its sites leave the map, leaving Erligang and Panlongcheng cultures.
- **Panlongcheng culture separated:** its area was removed from Erligang; Panlongcheng culture (about 1600–1350 BCE, Jianghan, centred on Panlongcheng) was added and Panlongcheng site reassigned to it.
- **“Yinxu culture” removed; replaced by “late Shang”:** Yinxu is no longer used as a culture name; its polygon became the dynasty layer’s late Shang range, extended slightly northwards. Yinxu site remains a point (a World Heritage site, shown with a major red dot and a permanent label); Huanbei Shang City and Subutun cemetery remain late-Shang sites without a culture affiliation.
- **Dawenkou range corrected:** the original GEODATA density threshold missed low-density parts of the peninsula; for Dawenkou all cells with density > 0 were included and smoothed, so the range now covers the Shandong Peninsula (tested with peninsula points such as 121.8°E, 37.2°N).
- Current totals: **66 cultures, 134 sites (12 without a culture affiliation), 77 culture-range features, 3 schematic dynasty features**. See `docs/%E7%8E%8B%E6%9C%9D%E5%B1%82%E4%B8%8E%E5%A4%8F%E5%95%86%E8%8C%83%E5%9B%B4.md`.

### Chinese/English switching (2026-12-24)

- A language button at the top right (above the text panel) shows `EN` in Chinese mode; click once for English (`ZH` shown) and again to return. It follows the dark-green/gold visual system.
- English content is in `data/i18n_en.json` (about 69 KB): interface strings; names, short labels and summaries for 66 cultures; names, notes, provinces and status for 134 sites; three dynasty summaries; 79 “World in This Year” notes; sources; period/region/status vocabularies; map labels, detail pages, lists, legend, timeline ticks, playback and music buttons and hints all switch together. No Chinese interface text remains in English mode except the `ZH` button itself.
- In English mode the Wikipedia section shows only “View source on Wikipedia ↗” links for English-language references; Chinese mode keeps the Chinese Wikipedia titles and snippets.
- `?lang=en` opens the English interface directly. Switching writes `lang=en` into the URL; switching back removes it.
- English translations are manual. Where OCR-derived notes are garbled, the English version marks `[OCR partly garbled]` rather than inventing content. Culture, site and dynasty names use conventional English names or pinyin.

### Right-hand panel consistency check (2026-12-24)

- **Overview:** counts, present-culture chips, site list and dynasty line are computed live from data. Examples: at 3000 BCE, 10 cultures and 27 sites; at 1600 BCE, 10 cultures and 14 sites, with Erlitou absent and Erligang plus Panlongcheng present; at 1350 BCE, late Shang. English singular/plural forms were corrected.
- **Culture details:** Erlitou (1750–1600), Erligang (1600–1350; sites Zhengzhou Shang City and Yanshi Shang City), Panlongcheng (1600–1350; site Panlongcheng), Taosi (range note centred on the Linfen Basin) and Dawenkou agree with map data. English culture names include “Culture” where appropriate; short map labels remain Yangshao, Erligang, Wangwan III and so on.
- **Site details:** at 1600 BCE Erlitou site shows “Not present in this year”; Zhengzhou Shang City and Yanshi Shang City belong to Erligang, Panlongcheng site to Panlongcheng culture; Yinxu, Huanbei Shang City and Subutun are late-Shang sites with no culture layer and show the specific late-Shang badge/note; Zengpiyan keeps “Not assigned to a named culture (site point only)”.
- **OCR notes versus revised chronology:** for three conflict intervals the panel displays “The World in This Year · Editorial note” in both languages: 1850–1751 BCE (Erlitou enters around 1750 BCE), 1600–1520 BCE (Xia → early–middle Shang; Erlitou leaves; Erligang/Panlongcheng present), and 1350–1300 BCE (late Shang begins at 1350; no separate “middle Shang” layer; Pan Geng’s move to Yin around 1300 belongs to early late Shang). Elsewhere the OCR translation is shown as before; original OCR text remains in `data/timeline.json`. The source line states that the note follows this atlas’s revised chronology.
- **Bilingual check:** verified across 1850/1827/1751/1750/1600/1550/1520/1510/1350/1300/1260/3000/8000 BCE and for Erlitou, Erligang, Panlongcheng, Yinxu and Zengpiyan details: no Chinese characters and no JavaScript errors in English mode.

### Detail-panel cleanup and versioning (2026-12-25)

- The detail panels for cultures, sites and dynasties no longer show a “Sources & conventions” block or bottom caveat notes; the English heading is simply “Wikipedia”.
- The page title row shows the version number (`V1.0.0` at release) in small text aligned with the bottom of the title. The single source of truth is `APP_VERSION` in `js/app.js`; it is mirrored into the visible label and the `version` meta tag.
- Versions are never bumped automatically. A normal publish keeps the current version and tag; a version bump happens only on explicit instruction. Each version release records what changed relative to the previous tag in GitHub Release notes/CHANGELOG, and old versions remain available through Git history and tags.

## 8. Phase 2 roadmap

1. Add literature citations item by item (textbooks, excavation reports, heritage lists, papers) and cross-check culture dates and coordinates.
2. Refine ranges and add more cultures (including local types) using reference-folder images and distribution maps.
3. Expand sites systematically (provincial protected sites, important settlements, cemeteries and city sites).
4. **Palaeogeography (pending):** build time-sliced schematic layers for the Holocene coastline and ancient wetlands, especially the Yunmeng Marshes in the Jianghan Plain, while keeping modern provincial boundaries as reference; a detailed proposal is kept in the workspace memo outside this repository.
5. Continue validation on mobile and desktop and publish accepted changes through the existing GitHub Pages workflow.

## 9. Tools and reproduction

Scripts in `tools\` use project-relative paths only and write nothing outside the project:

- `extract_frames.py`, `make_contact_sheet.py`, `ocr_frames.py` — frame extraction, contact sheets, batch OCR.
- `build_timeline.py` — OCR results → `data/timeline.json`.
- `build_dataset.py` — culture/site/range data → `data/*.json|geojson`.
- `apply_geodoi_ranges.py` — GEODATA-derived density-grid ranges for northern cultures.
- `enrich_sources.py` — batch Wikipedia reference metadata.
- `prepare_basemap.py` — basemap cropping and simplification.
- `generate_docs.py` — generated lists and documentation.
- `qa_page.py` — Playwright smoke tests (details, slider, keyboard, deep links, mobile viewport).
- `qa_playback.py` — DOM stability regression during playback; `qa_music.py` — music start, toggle, volume and shuffling checks.
- `build_dist.py` — builds the minimal `dist\` bundle for GitHub Pages.
- Rebuild order for full dataset regeneration: `build_dataset.py` → `apply_geodoi_ranges.py` → `enrich_sources.py` → `generate_docs.py` → `build_dist.py`.

Dependencies are installed locally in `tools\pylib` (not system-wide): imageio-ffmpeg, Pillow, numpy, opencv-python-headless, rapidocr_onnxruntime, onnxruntime, shapely and Playwright.

## 10. Third-party assets and licenses

- **Leaflet 1.9.4** (BSD-2-Clause) — local `basemap\leaflet.js` and `leaflet.css`.
- **Natural Earth** (public domain) — land, rivers and lakes.
- **DataV GeoAtlas** (Alibaba Cloud) — modern provincial boundaries; used as a reference only; publication follows its terms.
- Reference site <https://deanchen.me/jiangshan-map/> (GitHub: `DeanChensj/jiangshan-map`, GPL-3.0): only the “timeline + map” interaction idea was referenced; no code or data was copied into this project.
- The GitHub project `itsnone-liu/shanggu-atlas` (no licence) was consulted for chronological leads only; no data or code was copied into the page; downloaded files remain in `build\reference\` and are not published.
- Reference materials and videos supplied by the maintainer are used for content checking only; no footage/images are included in the site or its published bundle.
- **Moongate** — Tsorthan Grove, CC0. **A Great Stirring** — Elyvilon, CC BY 4.0 (attribution in `audio\bgm\CREDITS.md` and in the music button tooltip).

## 11. Data notes: citations, video and music (2026-12-24)

- **GEODATA source:** GEODATA, *Human Activity in Northern China during the Neolithic* (Liu Xinrui, Zhang Xuezhen, Zheng Jingyun, 2025; DOI: 10.3974/geodb.2025.05.01.V1), used for nine northern culture density ranges. Raw NetCDF files live only in `build/reference/` and are not published; only derived polygons are included.
- **Reference regeneration:** rerunning `tools\build_dataset.py` overwrites `refs`; run `tools\enrich_sources.py` afterwards to restore Wikipedia reference links/snippets (cached, fast).
- **Wikipedia links:** previously generated by batch querying the Chinese Wikipedia API for culture and site entries; matched **57/66 cultures** and **101/134 sites**. The comparison table is in `docs/%E5%BC%95%E6%96%87%E5%AF%B9%E7%85%A7.md`. Wikipedia dates/claims may differ from this atlas’s approximations; published literature and excavation reports take precedence.
- **Added videos:** three additional videos were frame-checked; conclusions are in `docs/%E6%96%B0%E5%A2%9E%E8%A7%86%E9%A2%91%E5%AF%B9%E7%85%A7.md`. “Zhu Kanggou culture” and “Zhu Kanggou site” were added from video labels and public sources; other dates were not changed merely to match video text.
- **Background music:** two tracks chosen by the maintainer — **Moongate** (Tsorthan Grove, CC0) and **A Great Stirring** (Elyvilon, CC BY 4.0) — are served locally from `audio\bgm\` and shuffled so the same track does not repeat consecutively. The music toggle is on by default; the volume control (default 35%) is in the adjacent `🔊` popover. Browsers may block audible autoplay before the first user gesture; the first click, key press or drag starts the music, and the button can also pause it. Unused candidates remain under `audio\candidates\` (not part of Git).
- The earlier “top `Data notes` button” was removed at the maintainer’s request; documentation stays in the README and docs.

## 12. Known published version notes

- **V1.0.0** (2026-12-25): first formal release. Mobile layout prioritising the map (62 px timeline, collapsible overview panel, relocated legend); automatic timeline playback from 10000 BCE; playback no longer causes cursor/button flicker; detail-panel cleanup; `V1.0.0` displayed beside the title; local-preview launcher fixes.
- Release notes: <https://github.com/dqw979121/prehistoric-map/releases/tag/v1.0.0>.
