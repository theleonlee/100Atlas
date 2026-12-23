const ATLAS_ZOOM_DURATION = 300;
const ATLAS_INITIAL_BOUNDS = [[20, 119], [39, 140]];
const map = L.map('map', {zoomControl: false, zoomAnimationDuration: ATLAS_ZOOM_DURATION, zoomAnimationThreshold: 19, minZoom: 2, maxZoom: 19, attributionControl: false}).fitBounds(ATLAS_INITIAL_BOUNDS);
map.getContainer().style.setProperty('--atlas-zoom-duration', `${ATLAS_ZOOM_DURATION}ms`);
L.control.attribution({prefix: false}).addTo(map);
// 切換底圖不重建地標或個人紀錄。
const osmCredit = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const basemaps = new Map();
let activeBasemap;
function setBasemap(id) {
    if (!basemaps.has(id)) {
        let layer;
        if (id === 'smooth') {
            layer = L.tileLayer('https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png', {
                maxZoom: 20,
                attribution: '&copy; <a href="https://stadiamaps.com/">Stadia Maps</a> &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> ' + osmCredit
            });
        } else if (id === 'liberty' || id === 'positron' || id === 'quiet') {
            if (!L.maplibreGL) { notify('底圖元件載入失敗，請重新整理。'); return; }
            layer = L.maplibreGL({
                style: id === 'quiet' ? new URL('assets/maps/standard.json?v=overview-detail-1', location.href).href : `https://tiles.openfreemap.org/styles/${id}`,
                transformRequest: id === 'quiet' ? (url, type) => ({
                    url: type === 'Tile' && url.startsWith('https://tiles.openfreemap.org/') && !/\.(png|jpg)(\?|$)/.test(url) ? `atlas-zh://${url}` : url
                }) : undefined,
                attributionControl: false,
                attribution: '<a href="https://openfreemap.org/">OpenFreeMap</a> &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> ' + osmCredit
            });
        } else {
            layer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, attribution: osmCredit});
        }
        layer.on('tileerror', () => {
            if (activeBasemap === layer) notify('底圖載入失敗，請檢查網路連線後重新整理。');
        });
        basemaps.set(id, layer);
    }
    if (activeBasemap) map.removeLayer(activeBasemap);
    activeBasemap = basemaps.get(id);
    activeBasemap.addTo(map);
    if (activeBasemap.getMaplibreMap && !activeBasemap.atlasErrorBound) {
        activeBasemap.atlasErrorBound = true;
        activeBasemap.getMaplibreMap().on('error', () => {
            if (activeBasemap === basemaps.get(id)) notify('底圖暫時載入失敗，請檢查網路連線後重新整理。');
        });
    }
    notify('');
    const url = new URL(location.href); url.searchParams.set('basemap', id); history.replaceState(null, '', url);
}
setBasemap('quiet');
