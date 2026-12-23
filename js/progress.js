function summarizeProgress(places) {
    const series = new Map(ATLAS_LIST.map(atlas => [atlas.id, {total: 0, complete: 0}]));
    const totals = {complete: 0, interested: 0, incomplete: 0};
    for (const place of places) {
        const status = record(place).status;
        const counts = series.get(place.atlas.id);
        totals[status]++;
        counts.total++;
        if (status === 'complete') counts.complete++;
    }
    return {...totals, series};
}

function createProgressTrack(className, color, complete, total) {
    const track = textElement('div', '', className);
    const fill = textElement('div', '', 'fill');
    fill.style.width = `${total ? 100 * complete / total : 0}%`;
    fill.style.background = color;
    track.append(fill);
    return track;
}

function renderMapProgress(series) {
    const container = $('map-progress');
    const tracks = [];
    for (const atlas of ATLAS_LIST) {
        const {total, complete} = series.get(atlas.id);
        if (!state.enabled.has(atlas.id) || !complete) continue;
        const track = createProgressTrack('map-progress-track', COLORS[atlas.id], complete, total);
        track.setAttribute('role', 'progressbar');
        track.setAttribute('aria-label', atlas.name);
        track.setAttribute('aria-valuemax', total);
        track.setAttribute('aria-valuenow', complete);
        tracks.push(track);
    }
    container.replaceChildren(...tracks);
    container.hidden = !tracks.length;
}

function renderProgress() {
    $('progress').replaceChildren();
    const stats = summarizeProgress(state.places);
    renderMapProgress(stats.series);
    updateProgressResetAvailability();
    const scope = failedSeries.size ? '已載入系列：' : '';
    $('progress-total').textContent = `${scope}已完成 ${stats.complete} / ${state.places.length} · 有興趣 ${stats.interested} · 未完成 ${stats.incomplete}`;
    ATLAS_LIST.forEach(atlas => {
        const {total, complete} = stats.series.get(atlas.id);
        const row = textElement('div', '', 'progress-row');
        const percent = total ? Math.round(complete / total * 100) : 0;
        const failed = failedSeries.has(atlas.id);
        const summary = failed ? '載入失敗' : `${complete} / ${total} · ${percent}%`;
        const label = textElement('div', '', 'progress-row-label');
        label.append(textElement('span', atlas.name), textElement('span', summary));
        row.append(label);
        if (!failed) {
            const track = createProgressTrack('series-progress-track', COLORS[atlas.id], complete, total);
            track.setAttribute('aria-hidden', 'true');
            row.append(track);
        }
        $('progress').append(row);
    });
    if ($('progress-dialog').open && !$('achievement-panel').hidden) refreshAchievementBook();
}

function updateProgressResetAvailability() {
    const ready = accountSync.user ? accountSync.online && !accountSync.busy : storageAvailable;
    $('open-progress-reset').disabled = !ready || failedSeries.size > 0 || !state.places.length;
}

const progressResetDialog = $('progress-reset-dialog');
const progressResetSummary = $('progress-reset-summary');
const progressResetDescription = progressResetSummary.textContent;
const progressResetCancel = $('cancel-progress-reset');
const progressResetConfirm = $('confirm-progress-reset');
let progressResetOwner = null;
let progressResetPending = false;

$('open-progress-reset').onclick = () => {
    progressResetOwner = accountSync.user;
    progressResetSummary.textContent = progressResetOwner
        ? '確定清除 Google 帳號的所有造訪紀錄？'
        : progressResetDescription;
    $('progress-reset-error').textContent = '';
    progressResetDialog.showModal();
};
progressResetCancel.onclick = () => progressResetDialog.close();
function finishProgressReset(owner) {
    state.drafts.clear();
    state.selected = null;
    state.hoveredId = null;
    $('save-message').textContent = '';
    $('detail').hidden = true;
    closePanel();
    map.closePopup();
    resetFilters();
    if (owner) {
        accountSync.pendingAchievement = null;
        accountSync.records = new Map();
        refreshRecords(accountRecord);
        watchAccountRecords(owner);
    } else {
        refreshStoredRecords();
    }
    progressResetDialog.close();
    $('progress-dialog').close();
    map.fitBounds(ATLAS_INITIAL_BOUNDS, {animate: false});
}

progressResetDialog.addEventListener('cancel', event => {
    if (progressResetPending) event.preventDefault();
});

progressResetConfirm.onclick = async () => {
    const owner = progressResetOwner;
    if (progressResetPending || accountSync.user !== owner) return;
    if (owner && (!accountSync.online || accountSync.busy)) {
        $('progress-reset-error').textContent = '請先確認帳號已同步，再試一次。';
        return;
    }
    progressResetPending = true;
    progressResetCancel.disabled = true;
    progressResetConfirm.disabled = true;
    $('progress-reset-error').textContent = '';
    if (owner) {
        accountSync.busy = true;
        renderAccountControls();
    }
    try {
        if (owner) await accountSync.client.reset();
        else resetStoredProgress(state.places);
        if (accountSync.user === owner) finishProgressReset(owner);
    } catch (error) {
        if (accountSync.user !== owner) return;
        if (owner) watchAccountRecords(owner);
        else refreshStoredRecords();
        $('progress-reset-error').textContent = owner
            ? '無法確認帳號重置結果。請等同步完成後再確認。' + (error.resetCode ? `（${error.resetCode}）` : '')
            : '無法重置進度。請確認瀏覽器儲存設定後再試。';
    } finally {
        progressResetPending = false;
        progressResetCancel.disabled = false;
        progressResetConfirm.disabled = false;
        if (owner && accountSync.user === owner) {
            accountSync.busy = false;
            renderAccountControls();
        }
    }
};
function fitResults() { const places = filteredPlaces(); if (!places.length) return notify('目前沒有可定位的地標'); map.fitBounds(L.latLngBounds(places.map(p => [p.lat, p.lng])), {padding: [35, 35], maxZoom: 12}); }
