function filteredPlaces() { const q = normalized($('search').value); return state.places.filter(p => state.enabled.has(p.atlas.id) && (state.status === 'all' || record(p).status === state.status) && (!q || p.searchText.includes(q))); }
function render() {
    const places = filteredPlaces();
    updateMarkerLayers(places);
    $('count').textContent = `${places.length} 筆`;
    const fragment = document.createDocumentFragment();
    for (const p of places) {
        const r = record(p); const button = textElement('button', '', 'result' + (state.selected?.id === p.id ? ' active' : ''));
        button.type = 'button'; button.setAttribute('aria-label', `${displayPlaceName(p)}，${p.atlas.name}，${labels[r.status] || '未完成'}`);
        const dot = textElement('span', '', 'dot'); dot.style.background = r.status === 'interested' ? '#ee4266' : COLORS[p.atlas.id]; dot.style.opacity = r.status === 'incomplete' ? '.5' : '1';
        const info = document.createElement('span');
        info.append(textElement('span', displayPlaceName(p), 'result-name'));
        if (!p.display_name && p.name_jp && p.name_jp !== displayPlaceName(p)) { const japanese = textElement('span', p.name_jp, 'result-japanese'); japanese.lang = 'ja'; info.append(japanese); }
        info.append(textElement('span', [p.atlas.name, locationName(p)].filter(Boolean).join(' · '), 'result-sub'));
        button.append(dot, info); if (r.status !== 'incomplete') button.append(textElement('span', labels[r.status], 'result-state'));
        button.onclick = () => selectPlace(p); fragment.append(button);
    }
    if (!places.length) fragment.append(textElement('p', '沒有符合的地標。試著更換關鍵字或重設篩選。', 'empty'));
    $('results').replaceChildren(fragment);
    document.querySelectorAll('[data-status]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.status === state.status)));
    renderProgress();
}
// 注音／拼音選字期間不重繪結果，也不把選字的 Enter 當成定位指令。
function closePanel() {
    $('sidebar').classList.remove('open');
    $('toggle-filters').setAttribute('aria-expanded', 'false');
    $('toggle-list').setAttribute('aria-expanded', 'false');
}
function openPanel(mode) {
    stashDraft(); $('detail').hidden = true;
    $('sidebar').dataset.panel = mode;
    $('panel-title').textContent = mode === 'filters' ? '篩選' : ($('search').value.trim() ? '搜尋結果' : '地標清單');
    $('sidebar').classList.add('open');
    $('toggle-filters').setAttribute('aria-expanded', String(mode === 'filters'));
    $('toggle-list').setAttribute('aria-expanded', String(mode === 'results'));
}
function searchChanged() {
    render();
    if ($('search').value.trim()) openPanel('results');
    else closePanel();
}
let searchComposing = false;
$('search').addEventListener('compositionstart', () => { searchComposing = true; });
$('search').addEventListener('compositionend', () => {
    searchComposing = false;
    searchChanged();
});
$('search').addEventListener('input', e => {
    if (!searchComposing && !e.isComposing) searchChanged();
});
document.querySelectorAll('[data-status]').forEach(b => b.onclick = () => { state.status = b.dataset.status; render(); });
function resetFilters() {
    state.enabled = new Set(ATLAS_LIST.map(atlas => atlas.id));
    state.status = 'all';
    $('search').value = '';
    document.querySelectorAll('#series input').forEach(input => input.checked = true);
}
$('reset').onclick = () => { resetFilters(); render(); };
$('fit').onclick = fitResults;
$('zoom-in').onclick = () => map.zoomIn();
$('zoom-out').onclick = () => map.zoomOut();
$('search').addEventListener('keydown', e => { if (searchComposing || e.isComposing || e.keyCode === 229) return; if (e.key === 'Enter') { const results = filteredPlaces(); if (results.length === 1) selectPlace(results[0]); else fitResults(); } });
document.addEventListener('keydown', e => { if (!e.isComposing && e.keyCode !== 229 && e.key === '/' && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)) { e.preventDefault(); $('search').focus(); } });
$('close-detail').onclick = () => { stashDraft(); state.selected = null; $('detail').hidden = true; map.closePopup(); map.invalidateSize(); render(); };
$('record-form').addEventListener('input', () => {
    stashDraft();
    $('save-message').textContent = state.drafts.has(state.selected?.id) ? '尚未儲存的內容' : '';
});

function saveSelectedRecord(next, message) {
    const place = state.selected;
    if (accountSync.user) {
        saveAccountRecord(place, next, message);
        return;
    }
    const before = next.status === 'complete' && record(place).status !== 'complete'
        ? achievementProgress(state.places) : null;
    try {
        savePlaceRecord(place.id, next);
    } catch {
        stashDraft();
        $('save-message').textContent = '儲存失敗，請確認瀏覽器儲存空間與權限。';
        return;
    }
    state.records[place.id] = next;
    stashDraft();
    reconcileAchievementNotice();
    render();
    $('save-message').textContent = message;
    if (before) announceNewAchievements(before);
}

$('record-form').onsubmit = event => {
    event.preventDefault();
    if (!state.selected) return;
    saveSelectedRecord({
        status: $('record-status').value,
        date: $('record-date').value,
        note: $('record-note').value
    }, '紀錄已儲存。');
};
$('overview').onclick = () => openProgressDialog();
$('close-progress').onclick = () => $('progress-dialog').close();
$('toggle-list').onclick = () => {
    if ($('sidebar').classList.contains('open') && $('sidebar').dataset.panel === 'results') closePanel();
    else openPanel('results');
};
$('toggle-filters').onclick = () => {
    if ($('sidebar').classList.contains('open') && $('sidebar').dataset.panel === 'filters') closePanel();
    else openPanel('filters');
};
$('close-sidebar').onclick = closePanel;
$('clear-search').onclick = () => { $('search').value = ''; searchChanged(); $('search').focus(); };
map.on('click', () => { closePanel(); stashDraft(); $('detail').hidden = true; state.selected = null; state.hoveredId = null; map.closePopup(); orderMarkers(); });
window.addEventListener('beforeunload', e => { if (state.drafts.size) { e.preventDefault(); e.returnValue = ''; } });

function refreshStoredRecords() {
    refreshRecords(readPlaceRecord);
}

function refreshRecords(readRecord) {
    for (const place of state.places) {
        const previous = record(place);
        const current = readRecord(place.id);
        const draft = state.drafts.get(place.id);
        state.records[place.id] = current;
        if (!draft) continue;
        const fields = Object.keys(current);
        for (const field of fields) {
            if (draft[field] === previous[field]) draft[field] = current[field];
        }
        if (fields.every(field => draft[field] === current[field])) state.drafts.delete(place.id);
    }
    reconcileAchievementNotice();
    render();
    refreshSelectedRecord();
}

function refreshSelectedRecord() {
    if (!state.selected) return;
    const draft = state.drafts.get(state.selected.id);
    const current = draft || record(state.selected);
    if ($('record-status').value !== current.status) $('record-status').value = current.status;
    if ($('record-date').value !== current.date) $('record-date').value = current.date;
    if ($('record-note').value !== current.note) $('record-note').value = current.note;
    const message = $('save-message');
    if (message.textContent === '尚未儲存的內容' && !draft) message.textContent = '';
    else if (!message.textContent && draft) message.textContent = '尚未儲存的內容';
}
window.addEventListener('storage', event => {
    if (!accountSync.user && event.storageArea === localStorage) refreshStoredRecords();
});
