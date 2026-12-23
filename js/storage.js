// 正式版持續使用 id、id_date、id_note；不讀寫獨立預覽紀錄。
const PLACE_STATUSES = new Set(['incomplete', 'interested', 'complete']);
function readStoredPlaceRecord(id) {
    const status = localStorage.getItem(id);
    return {status: PLACE_STATUSES.has(status) ? status : 'incomplete',
        date: localStorage.getItem(`${id}_date`) || '',
        note: localStorage.getItem(`${id}_note`) || ''};
}
function readPlaceRecord(id) {
    try {
        return readStoredPlaceRecord(id);
    } catch (error) {
        storageAvailable = false;
        return {status: 'incomplete', date: '', note: ''};
    }
}

function placeRecordKeys(id) {
    return [String(id), `${id}_date`, `${id}_note`];
}

function savePlaceRecord(id, value) {
    if (!PLACE_STATUSES.has(value.status)) throw new Error('無效的地標狀態');
    const keys = placeRecordKeys(id);
    const previous = keys.map(key => localStorage.getItem(key));
    try {
        [value.status, value.date, value.note].forEach((text, index) => localStorage.setItem(keys[index], text));
    } catch (error) {
        // 若日期或備註寫入失敗，盡可能恢復本次操作前的三個欄位。
        keys.forEach((key, index) => {
            try { if (previous[index] === null) localStorage.removeItem(key);
                else localStorage.setItem(key, previous[index]); } catch (_) { /* 交由介面提示儲存失敗 */ }
        });
        throw error;
    }
}

function resetStoredProgress(places) {
    const entries = places.flatMap(({id}) => placeRecordKeys(id))
        .map(key => [key, localStorage.getItem(key)])
        .filter(([, value]) => value !== null);
    let removed = 0;
    try {
        for (const [key] of entries) {
            localStorage.removeItem(key);
            removed++;
        }
    } catch (error) {
        for (const [key, value] of entries.slice(0, removed)) {
            try { localStorage.setItem(key, value); } catch (_) { /* 已無法寫入瀏覽器儲存空間 */ }
        }
        throw error;
    }
}
