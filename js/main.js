async function loadAtlasData(atlas) {
    const url = `${atlas.file}?v=${ATLAS_DATA_VERSION}`;
    let response;
    try { response = await fetch(url, {cache: 'no-cache'}); }
    catch (_) { response = await fetch(url, {cache: 'no-cache'}); } // 短暫連線失敗只重試一次
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('地標資料必須是陣列');
    return data;
}
async function init() {
    const checkboxes = new Map();
    for (const atlas of ATLAS_LIST) {
        const label = textElement('label', '', 'series-row');
        const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = true;
        const dot = textElement('span', '', 'dot'); dot.style.background = COLORS[atlas.id];
        const count = textElement('span', '…', 'series-count');
        label.append(checkbox, dot, textElement('span', atlas.name), count); $('series').append(label);
        checkboxes.set(atlas.id, {checkbox, count});
        checkbox.onchange = () => {
            checkbox.checked ? state.enabled.add(atlas.id) : state.enabled.delete(atlas.id); render();
        };
    }
    const results = await Promise.allSettled(ATLAS_LIST.map(loadAtlasData));
    const ids = new Set();
    results.forEach((result, index) => {
        const atlas = ATLAS_LIST[index];
        try {
            if (result.status === 'rejected') throw result.reason;
            const seriesIds = new Set();
            const places = result.value.map(source => {
                if (typeof source.id !== 'string' || !source.id || ids.has(source.id) || seriesIds.has(source.id)) throw new Error('地標 ID 重複或無效');
                if (!Number.isFinite(source.lat) || !Number.isFinite(source.lng) || Math.abs(source.lat) > 90 || Math.abs(source.lng) > 180) throw new Error('地標座標無效');
                seriesIds.add(source.id);
                return {...source, atlas, searchText: placeSearchText(source, atlas)};
            });
            for (const id of seriesIds) ids.add(id);
            checkboxes.get(atlas.id).count.textContent = places.length;
            for (const place of places) {
                state.records[place.id] = readPlaceRecord(place.id);
                state.places.push(place); createAtlasMarker(place);
            }
        } catch (error) {
            failedSeries.add(atlas.id);
            checkboxes.get(atlas.id).count.textContent = '載入失敗';
            console.error(`無法載入${atlas.name}`, error);
        }
    });
    render();
    if (failedSeries.size) notify('部分系列載入失敗，其他系列仍可使用。請重新整理再試。');
    else if (!storageAvailable) notify('瀏覽器無法讀取紀錄；請確認網站儲存權限，原紀錄不會被清除。');
}
const atlasReady = init().catch(error => {
    notify('網站初始化失敗，請重新整理。'); console.error(error);
});
atlasReady.then(initAccountSync);
