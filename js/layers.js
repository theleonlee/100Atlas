// 只有主 Marker 參與群聚；陰影使用 CSS，不增加群聚計數。
function createSeriesClusterLayer(key) {
    const layer = L.markerClusterGroup({
    maxClusterRadius: zoom => {
        if (key === 'world:auto') return 70;
        if (key.startsWith('overview:taiwan:') && zoom <= 7) return 2000;
        if ((key.startsWith('overview:japan:九州:') || key.startsWith('overview:japan:中國:') || key.startsWith('overview:japan:北海道:')) && zoom <= 7) return 2000;
        if (zoom <= 5 || (key.startsWith('overview:korea:') && zoom <= 6) || (key.startsWith('korea100mountains:') && zoom <= 7)) return 2000;
        // 日本中距離先按地理距離拆成小群聚，仍可混合系列。
        if (key.startsWith('overview:japan:')) return zoom === 6 ? 100 : 72;
        return zoom < 8 ? 48 : 32;
    },
    disableClusteringAtZoom: 10,
    showCoverageOnHover: false,
    spiderfyOnMaxZoom: false,
    zoomToBoundsOnClick: false,
    removeOutsideVisibleBounds: true,
    animate: false,
    animateAddingMarkers: false,
    iconCreateFunction(cluster) {
        const count = cluster.getChildCount();
        const children = cluster.getAllChildMarkers();
        const colors = new Map();
        let opacity = 0;
        for (const child of children) {
            const style = child.atlasStyle;
            colors.set(style.fillColor, (colors.get(style.fillColor) || 0) + 1);
            opacity += style.fillOpacity;
        }
        const color = [...colors].sort((a, b) => b[1] - a[1])[0][0];
        const size = 20; // 群聚只比一般圓點稍大，不隨數量放大。
        return L.divIcon({className: 'atlas-cluster', iconSize: [size, size],
            html: `<span role="img" style="width:${size}px;height:${size}px;background:${markerFill(color, opacity / count)}" aria-label="${count} 個地標，點擊放大"></span>`});
    }
});
    layer.on('clusterclick clusterkeypress', event => {
        if (event.type === 'clusterkeypress' && event.originalEvent?.key !== 'Enter') return;
        const bounds = L.latLngBounds(event.layer.getAllChildMarkers().map(marker => marker.getLatLng()));
        map.fitBounds(bounds, {
            padding: [35, 35],
            maxZoom: map.getMaxZoom(),
            animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches
        });
        if (event.type === 'clusterkeypress') map.getContainer().focus();
    });
    // 僅中距離九州群聚使用本島代表位置，地標真實座標及範圍不變。
    const kyushuAnchors = {'北': [33.4, 130.7], '中': [32.6, 130.8], '南': [31.8, 130.8]};
    const anchor = key.startsWith('overview:japan:九州:') ? kyushuAnchors[key.split(':').pop()] : null;
    if (anchor) {
        const BaseCluster = layer._markerCluster;
        layer._markerCluster = BaseCluster.extend({
            _recalculateBounds() {
                BaseCluster.prototype._recalculateBounds.call(this);
                if (this._childCount && this._zoom >= 6 && this._zoom <= 7) this._latlng = L.latLng(anchor);
            }
        });
    }
    // 跨分組層級由下方的單次動畫處理，跳過舊群聚樹的縮放動畫。
    const nativeZoomEnd = layer._zoomEnd;
    layer._zoomEnd = function () {
        if (!this._map || clusterMode() !== activeClusterMode) return;
        return nativeZoomEnd.apply(this, arguments);
    };
    return layer.addTo(map);
}
// 群聚同時依系列與地區隔開；跨行政區地標依資料第一個所在地歸組。
const JAPAN_CLUSTER_REGIONS = {
    北海道: ['北海道'],
    東北: ['青森','岩手','宮城','秋田','山形','福島'],
    關東: ['茨城','栃木','群馬','埼玉','千葉','東京','神奈川'],
    中部: ['新潟','富山','石川','福井','山梨','長野','岐阜','靜岡','愛知'],
    近畿: ['三重','滋賀','京都','大阪','兵庫','奈良','和歌山'],
    中國: ['鳥取','島根','岡山','廣島','山口'],
    四國: ['德島','香川','愛媛','高知'],
    九州: ['福岡','佐賀','長崎','熊本','大分','宮崎','鹿兒島'],
    沖繩: ['沖繩']
};
function clusterRegion(place) {
    const atlasId = place.atlas.id;
    if (atlasId === 'korea100mountains') {
        const region = (place.region_zh || place.region_ko || place.id).split(/[／/]/)[0].trim();
        // 僅供群聚分組：都會區併入周邊道，原始所在地資料保持不變。
        const surroundingProvince = {
            '首爾特別市': '京畿道', '仁川廣域市': '京畿道',
            '釜山廣域市': '慶尚南道', '蔚山廣域市': '慶尚南道',
            '大邱廣域市': '慶尚北道', '光州廣域市': '全羅南道',
            '大田廣域市': '忠清南道', '世宗特別自治市': '忠清南道'
        };
        return surroundingProvince[region] || region;
    }
    if (atlasId.startsWith('japan') || atlasId === 'shikoku88' || atlasId === 'kumanoNakahechi') {
        const city = (place.city || '').split(/[／/]/)[0].replaceAll('徳', '德').replaceAll('県', '縣');
        for (const [region, prefectures] of Object.entries(JAPAN_CLUSTER_REGIONS)) {
            if (prefectures.some(prefecture => city.startsWith(prefecture))) return region;
        }
        return place.region || place.id;
    }
    return 'all';
}
let clusterTargetZoom = null;
function clusterMode() {
    const zoom = clusterTargetZoom ?? map.getZoom();
    return zoom <= 2 ? 'world' : zoom === 3 ? 'world-split' : zoom === 4 ? 'overview' : zoom === 5 ? 'regional' : zoom === 6 ? 'district' : zoom === 7 ? 'province' : 'series';
}
// 離島僅在道別視野獨立顯示；最遠視野仍併入南北群聚。
const KOREA_ISLAND_MARKERS = new Set(['km016', 'km053', 'km093']);
function clusterKey(place) {
    const mode = clusterMode();
    if (mode === 'world' || mode === 'world-split') {
        if (place.atlas.id === 'korea100mountains') return 'country:korea';
        const region = clusterRegion(place);
        if (region === 'all') return 'country:taiwan';
        if (mode === 'world') return 'country:japan';
        if (region === '北海道' || region === '沖繩') return `country:japan:${region}`;
        return ['東北', '關東', '中部'].includes(region) ? 'country:japan:東日本' : 'country:japan:西日本';
    }
    if (mode === 'overview') {
        if (place.atlas.id === 'korea100mountains') return 'distant:korea';
        const region = clusterRegion(place);
        if (region === 'all') return 'distant:taiwan';
        const combined = {中國: '中國四國', 四國: '中國四國', 關東: '中部關東', 中部: '中部關東', 近畿: '關西'};
        return `distant:japan:${combined[region] || region}`;
    }
    if ((mode === 'series' || mode === 'province') && place.atlas.id === 'korea100mountains' && KOREA_ISLAND_MARKERS.has(place.id)) return `island:${place.id}`;
    if (mode === 'series' || (mode === 'province' && place.atlas.id === 'korea100mountains')) return `${place.atlas.id}:${clusterRegion(place)}`;
    // 遠景以緯度作視覺分組，不更改行政區資料。
    if (place.atlas.id === 'korea100mountains') {
        if (mode === 'district') {
            const province = clusterRegion(place);
            const area = province.startsWith('京畿') ? '首都圈' : province.startsWith('江原') ? '江原' : province.startsWith('忠清') ? '忠清' : province.startsWith('慶尚') ? '慶尚' : '全羅';
            // 濟州在這一級仍與南側群組合併，下一級再獨立。
            return `overview:korea:${area}`;
        }
        return place.lat >= 36.5 ? 'overview:korea:north' : 'overview:korea:south';
    }
    if (mode === 'province' && place.atlas.id.startsWith('taiwan')) {
        const city = place.city || '';
        if (['s097', 's098', 's099', 's100'].includes(place.id)) return `island:taiwan:${place.id}`;
        const southernTip = /屏東|臺東|台東/.test(city) && place.lat < 22.7;
        if (place.atlas.id === 'taiwan100peaks' || (!southernTip && /花蓮|臺東|台東/.test(city))) {
            return `overview:taiwan:山區${place.lat >= 24 ? '北' : place.lat >= 23.3 ? '中' : '南'}`;
        }
        if (southernTip) return 'overview:taiwan:小百岳南端';
        if (/嘉義|臺南|台南|高雄|屏東/.test(city)) return 'overview:taiwan:小百岳嘉南高';
        if (/苗栗|臺中|台中|彰化|雲林|南投/.test(city)) return 'overview:taiwan:小百岳中部';
        return 'overview:taiwan:小百岳北部';
    }
    if (mode === 'district' && place.atlas.id === 'taiwan100peaks') return 'overview:taiwan:中部';
    if (mode === 'district' && place.atlas.id.startsWith('taiwan')) {
        if (/澎湖|金門|連江/.test(place.city || '')) return 'overview:taiwan:澎金馬';
        return `overview:taiwan:${place.lat >= 24.2 ? '北部' : place.lat >= 23.5 ? '中部' : '南部'}`;
    }
    const region = clusterRegion(place);
    if (mode === 'province' && region === '北海道') {
        if (place.lat < 42.3) return 'overview:japan:北海道:道南';
        if (place.id === 'jm001') return 'island:japan:利尻岳';
        return 'overview:japan:北海道近景';
    }
    if (mode === 'district' && region === '北海道') {
        if (place.id === 'jm008') return 'overview:japan:北海道:北部';
        return `overview:japan:北海道:${place.lng >= 143 ? '東部' : place.lat >= 43 ? '北部' : '南部'}`;
    }
    if ((mode === 'district' || mode === 'province') && region === '中國') {
        return `overview:japan:中國:${place.lng < 133.3 ? '西' : '東'}`;
    }
    if (mode === 'province' && place.id === 'jc098') return 'island:japan:今歸仁城';
    if (mode === 'province' && ['jcc086', 'jcc087', 'jm100'].includes(place.id)) return `island:japan:${place.id}`;
    if ((mode === 'district' || mode === 'province') && region === '九州') {
        return `overview:japan:九州:${place.lat >= 33 ? '北' : place.lat >= 32 ? '中' : '南'}`;
    }
    if (region === '近畿') {
        // 紀伊半島與京阪神分開；北側城市保留在關西群聚。
        const city = place.city || '';
        const kii = /和歌山|奈良|三重/.test(city) && place.lat < 34.6;
        return kii ? 'overview:japan:紀伊半島' : 'overview:japan:關西';
    }
    if (region !== 'all') return `overview:japan:${region}`;
    return 'overview:taiwan';
}
let activeClusterMode = clusterMode();
const seriesClusterLayers = new Map();
function clusterLayerFor(key) {
    if (!seriesClusterLayers.has(key)) {
        const layer = createSeriesClusterLayer(key);
        layer.on('animationend spiderfied unspiderfied', orderMarkers);
        seriesClusterLayers.set(key, layer);
    }
    return seriesClusterLayers.get(key);
}
const markerLabels = createPlaceLabels(map);
let visibleMarkerIds = new Set();
function markerPriority(place) {
    if (state.hoveredId === place.id) return 5;
    if (state.selected?.id === place.id) return 4;
    return {incomplete: 0, complete: 1, interested: 2}[record(place).status] || 0;
}
let markerOrderFrame = null;
function orderMarkers() {
    if (markerOrderFrame !== null) return;
    markerOrderFrame = requestAnimationFrame(() => {
        markerOrderFrame = null;
        applyMarkerOrder();
    });
}
function applyMarkerOrder() {
    const visible = state.places.filter(p => visibleMarkerIds.has(p.id))
        .sort((a, b) => markerPriority(a) - markerPriority(b) || a.id.localeCompare(b.id));
    for (const place of visible) {
        const marker = markers.get(place.id);
        if (map.hasLayer(marker)) marker.bringToFront();
    }
    markerLabels.refresh(state.selected?.id);
}
function updateMarkerLayers(places) {
    const next = new Set(places.map(p => p.id));
    const removeByKey = new Map(), addByKey = new Map();
    function enqueue(batches, key, marker) {
        if (!batches.has(key)) batches.set(key, []);
        batches.get(key).push(marker);
    }
    for (const id of visibleMarkerIds) {
        const marker = markers.get(id);
        if (!next.has(id)) enqueue(removeByKey, marker.atlasClusterKey, marker);
    }
    for (const place of places) {
        const marker = markers.get(place.id), key = clusterKey(place);
        if (visibleMarkerIds.has(place.id) && marker.atlasClusterKey !== key) {
            enqueue(removeByKey, marker.atlasClusterKey, marker);
        }
        if (!visibleMarkerIds.has(place.id) || marker.atlasClusterKey !== key) enqueue(addByKey, key, marker);
    }
    // 先移出所有舊群組，再加入新群組，避免同一 Marker 同時屬於兩棵群聚樹。
    for (const [key, batch] of removeByKey) clusterLayerFor(key).removeLayers(batch);
    for (const [key, batch] of addByKey) {
        for (const marker of batch) marker.atlasClusterKey = key;
        clusterLayerFor(key).addLayers(batch);
    }
    visibleMarkerIds = next;
    for (const p of places) markers.get(p.id).setStyle(markerStyle(p));
    for (const layer of seriesClusterLayers.values()) layer.refreshClusters();
    orderMarkers();
}
// A single screen-space transition runs with the map zoom, including regrouping.
// Native cluster animations are disabled so multiple groups cannot race over a shared pane.
let clusterSwitchPending = false;
let clusterMotion = null;
let zoomOrigins = [];
function clusterDescriptors(zoom, renderedOnly = false) {
    const parents = new Map();
    for (const id of visibleMarkerIds) {
        const marker = markers.get(id);
        let parent = marker;
        while (parent.__parent && parent.__parent._zoom >= zoom) parent = parent.__parent;
        if (renderedOnly && !parent.getElement()) continue;
        if (!parents.has(parent)) parents.set(parent, {parent, ids: new Set(), position: parent.getLatLng()});
        parents.get(parent).ids.add(id);
    }
    return [...parents.values()];
}
function stopClusterMotion() {
    if (!clusterMotion) return;
    for (const animation of clusterMotion.animations) animation.cancel();
    clusterMotion.overlay.remove();
    clusterMotion = null;
    map.getContainer().classList.remove('atlas-cluster-moving');
    clusterSwitchPending = false;
}
function rebuildClusterMode(zoom) {
    clusterTargetZoom = zoom;
    const mode = clusterMode();
    if (mode !== activeClusterMode) {
        const visible = state.places.filter(place => visibleMarkerIds.has(place.id));
        for (const layer of seriesClusterLayers.values()) {
            map.removeLayer(layer);
            layer.clearLayers();
            layer.off();
        }
        seriesClusterLayers.clear();
        visibleMarkerIds = new Set();
        activeClusterMode = mode;
        updateMarkerLayers(visible);
    }
    clusterTargetZoom = null;
}
function matchingDescriptor(descriptor, candidates) {
    let best = null, max = 0;
    for (const candidate of candidates) {
        let overlap = 0;
        for (const id of descriptor.ids) if (candidate.ids.has(id)) overlap++;
        if (overlap > max) { max = overlap; best = candidate; }
    }
    return best;
}
map.on('zoomstart', () => {
    // Capture current animated locations before cancelling an interrupted transition.
    if (clusterMotion) {
        const rect = map.getContainer().getBoundingClientRect();
        zoomOrigins = clusterMotion.sprites.map(sprite => {
            const box = sprite.element.getBoundingClientRect();
            return {...sprite.descriptor, screen: L.point(box.left - rect.left + box.width / 2, box.top - rect.top + box.height / 2)};
        });
        stopClusterMotion();
    } else {
        zoomOrigins = clusterDescriptors(map.getZoom(), true).map(item => ({...item, screen: map.latLngToContainerPoint(item.position)}));
    }
});
map.on('zoomanim', event => {
    if (!zoomOrigins.length || clusterMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const container = map.getContainer();
    container.classList.add('atlas-cluster-moving');
    rebuildClusterMode(event.zoom);
    const targets = clusterDescriptors(event.zoom);
    const overlay = document.createElement('div');
    overlay.className = 'atlas-cluster-motion';
    container.append(overlay);
    const motion = {overlay, animations: [], sprites: [], ended: false, zoomEnded: false};
    clusterMotion = motion;
    clusterSwitchPending = true;
    const center = map.project(event.center, event.zoom), half = map.getSize().divideBy(2);
    const collapsing = targets.length < zoomOrigins.length;
    const items = collapsing ? zoomOrigins : targets;
    for (const item of items) {
        const origin = collapsing ? item : matchingDescriptor(item, zoomOrigins);
        const target = collapsing ? matchingDescriptor(item, targets) : item;
        if (!origin || !target) continue;
        const parent = collapsing ? origin.parent : target.parent;
        const icon = parent.getAllChildMarkers ? parent._group.options.iconCreateFunction(parent) : parent.options.icon;
        const element = icon.createIcon();
        const dot = element.querySelector('.atlas-marker-dot');
        if (dot && parent.atlasStyle) {
            const style = parent.atlasStyle;
            dot.style.width = dot.style.height = `${style.radius * 2}px`;
            dot.style.borderWidth = `${style.weight}px`;
            dot.style.backgroundColor = markerFill(style.fillColor, style.fillOpacity);
        }
        element.classList.add('atlas-motion-sprite');
        element.setAttribute('aria-hidden', 'true');
        element.removeAttribute('tabindex');
        const to = map.project(target.position, event.zoom).subtract(center).add(half);
        const from = origin.screen;
        element.style.transform = `translate3d(${from.x}px, ${from.y}px, 0)`;
        overlay.append(element);
        const animation = element.animate([
            {transform: `translate3d(${from.x}px, ${from.y}px, 0)`},
            {transform: `translate3d(${to.x}px, ${to.y}px, 0)`}
        ], {duration: ATLAS_ZOOM_DURATION, easing: 'cubic-bezier(0,0,.25,1)', fill: 'forwards'});
        motion.animations.push(animation);
        motion.sprites.push({element, descriptor: collapsing ? origin : target});
    }
    Promise.all(motion.animations.map(animation => animation.finished.catch(() => {}))).then(() => {
        if (clusterMotion !== motion) return;
        motion.ended = true;
        if (motion.zoomEnded) stopClusterMotion();
    });
});
map.on('zoomend', () => {
    rebuildClusterMode(map.getZoom());
    if (clusterMotion) {
        clusterMotion.zoomEnded = true;
        // Wait one frame for all native groups to finish positioning their final icons.
        requestAnimationFrame(() => {
            if (clusterMotion?.ended) stopClusterMotion();
        });
    }
    zoomOrigins = [];
    orderMarkers();
});
map.on('dragstart', stopClusterMotion);
function revealMarker(place, callback) {
    const marker = markers.get(place.id);
    if (!marker || !visibleMarkerIds.has(place.id)) return;
    // 等待群聚動畫後逐級放大；在停止群聚的層級顯示地標。
    let attempts = 0, animationWaits = 0;
    function show() {
        if (clusterSwitchPending) { setTimeout(show, 60); return; }
        const markerLayer = clusterLayerFor(marker.atlasClusterKey);
        if (state.selected?.id !== place.id || !markerLayer.hasLayer(marker)) return;
        if (map.getPane('mapPane').classList.contains('leaflet-cluster-anim')) {
            if (++animationWaits < 30) setTimeout(show, 60);
            return;
        }
        const done = () => {
            if (state.selected?.id !== place.id) return;
            orderMarkers();
            if (callback) callback(marker);
        };
        if (map.hasLayer(marker)) return done();
        if (++attempts > 10) { notify('無法展開此地標，請點擊群聚點重試。'); return; }
        map.once('moveend', () => requestAnimationFrame(show));
        map.setView(marker.getLatLng(), Math.min(Math.max(10, map.getZoom() + 1), map.getMaxZoom()), {animate: true});
    }
    show();
}
