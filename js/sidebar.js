function renderPlaceSources(place) {
    const sources = [
        ['地標資料', place.source_url],
        ['座標', place.coordinate_source_url, place.coordinate_source_credit],
        ['原文名稱', place.name_jp_source_url],
        ['中文名稱', place.name_zh_source_url],
        ['英文名稱', place.name_en_source_url],
        ['別名', place.name_alias_review_source_url],
        ['系列名單參考', place.atlas.referenceUrl]
    ];
    const items = new Map();
    for (const [label, rawUrl, credit] of sources) {
        if (!rawUrl) continue;
        let url;
        try { url = new URL(rawUrl); } catch { continue; }
        if (url.protocol !== 'https:' && url.protocol !== 'http:') continue;
        const key = url.href;
        if (!items.has(key)) items.set(key, []);
        items.get(key).push(credit ? `${label}（${credit}）` : label);
    }
    const panel = $('detail-sources');
    panel.hidden = !items.size;
    const list = $('detail-source-links');
    list.replaceChildren();
    for (const [url, labels] of items) {
        const item = document.createElement('li');
        const link = textElement('a', labels.join('／'));
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        item.append(link);
        list.append(item);
    }
}
function stashDraft() {
    if (!state.selected) return;
    const draft = {status: $('record-status').value, date: $('record-date').value, note: $('record-note').value};
    const saved = record(state.selected);
    if (draft.status === saved.status && draft.date === saved.date && draft.note === saved.note) state.drafts.delete(state.selected.id);
    else state.drafts.set(state.selected.id, draft);
}
function centerPlaceOnMap(latLng) {
    const bounds = map.getContainer().getBoundingClientRect();
    const detail = $('detail');
    let {left, right, top, bottom} = bounds;
    if (!detail.hidden) {
        const panel = detail.getBoundingClientRect();
        if (panel.right >= right) bottom = Math.max(top, panel.top);
        else left = Math.max(left, panel.right);
    }
    const point = map.latLngToContainerPoint(latLng);
    const x = (left + right) / 2 - bounds.left;
    const y = (top + bottom) / 2 - bounds.top;
    map.panBy([point.x - x, point.y - y], {
        animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        duration: 0.35
    });
}

function selectPlace(p, move = true, showDetails = true) {
    stashDraft(); state.selected = p;
    $('detail').hidden = !showDetails;
    const number = placeNumber(p);
    $('detail-series').textContent = (p.atlas.detailName || p.atlas.name) + (number != null ? ` No. ${number}` : '');
    $('detail-name').textContent = displayPlaceName(p);
    $('detail-en').replaceChildren();
    for (const {name, lang} of alternatePlaceNames(p)) {
        const span = textElement('span', name); span.lang = lang; $('detail-en').append(span);
    }
    $('metadata').replaceChildren();
    const height = p.height ?? p.height_m;
    for (const [key, value] of [...placeNameDetails(p), ['名稱說明', p.name_note], ['地點', locationName(p)], ['地址', p.address], ['提示', p.same_location_ids?.length ? '此位置有兩枚章，可分別記錄。' : null], ['高度', height != null ? `${height.toLocaleString()} m` : null], ['座標', `${Number(p.lat).toFixed(4)}, ${Number(p.lng).toFixed(4)}`]]) {
        if (!value) continue; const row = document.createElement('div'); row.append(textElement('span', key), textElement('span', value)); $('metadata').append(row);
    }
    for (const id of p.same_location_ids || []) {
        const peer = state.places.find(place => place.id === id);
        if (!peer) continue;
        const button = textElement('button', `同地點：第${peer.official_no}號 ${displayPlaceName(peer)}`);
        button.onclick = () => selectPlace(peer, false, true); $('metadata').append(button);
    }
    renderPlaceSources(p);
    const r = state.drafts.get(p.id) || record(p);
    $('record-status').value = r.status; $('record-date').value = r.date; $('record-note').value = r.note;
    $('save-message').textContent = state.drafts.has(p.id) ? '尚未儲存的內容' : '';
    closePanel();
    map.invalidateSize();
    if (move) {
        map.setView([p.lat, p.lng], Math.max(map.getZoom(), 10), {animate: false});
    }
    render();
    revealMarker(p, marker => {
        if (showDetails) marker.closePopup(); else marker.openPopup();
        centerPlaceOnMap(marker.getLatLng());
    });
}
