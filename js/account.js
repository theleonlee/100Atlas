const accountSync = {
    client: null, user: null, stopRecords: null, records: new Map(),
    online: false, receivedRecords: false, listenerFailed: false, busy: false, pendingAchievement: null
};
const recordDraftsByAccount = new Map();
const accountStatus = $('account-status');

function accountRecord(id) {
    return accountSync.records.get(id) ?? cloudRecordFields();
}

function renderAccountControls() {
    const {client, user, busy, online, listenerFailed} = accountSync;
    $('account-sign-in').hidden = Boolean(user);
    $('account-sign-in').disabled = !client || busy;
    $('account-sign-out').hidden = !user;
    $('account-sign-out').disabled = busy;
    $('account-retry').hidden = !user || !listenerFailed;
    $('account-retry').disabled = busy;
    $('account-identity').textContent = user ? user.displayName || user.email || 'Google 帳號' : '';
    $('record-fields').disabled = Boolean(user && (!online || busy));
    $('record-storage-hint').textContent = user
        ? online ? '紀錄儲存於 Google 帳號，可跨裝置同步。' : '雲端連線恢復後即可儲存。'
        : '紀錄儲存於此瀏覽器。';
    updateProgressResetAvailability();
}

function watchAccountRecords(user) {
    accountSync.stopRecords?.();
    accountSync.online = false;
    accountSync.listenerFailed = false;
    accountStatus.textContent = '正在連線至帳號…';
    renderAccountControls();
    accountSync.stopRecords = accountSync.client.watchRecords(user.uid, (records, fromCache) => {
        if (accountSync.user !== user) return;
        const wasOnline = accountSync.online;
        accountSync.online = !fromCache;
        if (!fromCache) {
            const changed = !accountSync.receivedRecords || !sameAccountRecords(accountSync.records, records);
            accountSync.receivedRecords = true;
            accountSync.records = records;
            if (changed && state.places.length) refreshRecords(accountRecord);
            const pending = accountSync.pendingAchievement;
            if (pending && accountRecord(pending.id).status === 'complete') {
                accountSync.pendingAchievement = null;
                announceNewAchievements(pending.before);
            }
        }
        if (!accountSync.busy && (wasOnline !== accountSync.online || fromCache)) {
            accountStatus.textContent = fromCache ? '等待連線，雲端紀錄尚未確認。' : '';
        }
        renderAccountControls();
    }, () => {
        if (accountSync.user !== user) return;
        accountSync.online = false;
        accountSync.listenerFailed = true;
        accountStatus.textContent = '無法讀取雲端紀錄，請重新連線。';
        renderAccountControls();
    });
}

function sameAccountRecords(previous, current) {
    return previous.size === current.size && [...current].every(([id, value]) => {
        const old = previous.get(id);
        return old && value.status === old.status && value.date === old.date && value.note === old.note;
    });
}

function switchRecordAccount(user) {
    if (accountSync.user?.uid === user?.uid) {
        if (!user) {
            accountStatus.textContent = '登入後可在不同裝置使用同一份紀錄。';
            renderAccountControls();
        }
        return;
    }
    const previousUid = accountSync.user?.uid ?? null;
    if (state.selected) stashDraft();
    if ($('progress-reset-dialog').open) $('progress-reset-dialog').close();
    recordDraftsByAccount.set(previousUid, state.drafts);
    accountSync.stopRecords?.();
    accountSync.stopRecords = null;
    accountSync.user = user;
    accountSync.records = new Map();
    accountSync.online = false;
    accountSync.receivedRecords = false;
    accountSync.listenerFailed = false;
    accountSync.busy = false;
    accountSync.pendingAchievement = null;
    accountStatus.textContent = user ? '正在連線至帳號…' : '已登出，正在使用此瀏覽器的紀錄。';
    // Clear the old view before restoring this account’s own form drafts.
    state.drafts = new Map();
    $('save-message').textContent = '';
    dismissAchievementNotice();
    refreshRecords(user ? accountRecord : readPlaceRecord);
    state.drafts = recordDraftsByAccount.get(user?.uid ?? null) ?? new Map();
    refreshSelectedRecord();
    renderAccountControls();
    if (user) watchAccountRecords(user);
}

async function runAccountAction(action, failureMessage) {
    if (accountSync.busy) return;
    const owner = accountSync.user;
    accountSync.busy = true;
    renderAccountControls();
    try {
        await action(owner);
    } catch (error) {
        if (accountSync.user === owner) accountStatus.textContent = failureMessage(error);
    } finally {
        if (accountSync.user === owner) {
            accountSync.busy = false;
            renderAccountControls();
        }
    }
}

function saveAccountRecord(place, next, message) {
    const saved = record(place);
    const changes = Object.fromEntries(Object.entries(next).filter(([key, value]) => saved[key] !== value));
    if (!Object.keys(changes).length || !accountSync.online || accountSync.busy) return;
    stashDraft();
    if (changes.status === 'complete') {
        accountSync.pendingAchievement = {id: place.id, before: achievementProgress(state.places)};
    }
    runAccountAction(async owner => {
        $('save-message').textContent = '正在同步…';
        try {
            await accountSync.client.save(owner.uid, place.id, changes);
        } catch (error) {
            if (accountSync.user === owner) accountSync.pendingAchievement = null;
            if (accountSync.user === owner && state.selected?.id === place.id) {
                $('save-message').textContent = '同步失敗，未儲存的內容已保留在此頁。';
            }
            throw error;
        }
        if (accountSync.user !== owner) return;
        if (state.selected?.id === place.id) $('save-message').textContent = message;
        accountStatus.textContent = '';
    }, () => '無法同步紀錄，請確認連線後再儲存。');
}

function bindAccountControls() {
    $('account-sign-in').onclick = () => runAccountAction(() => accountSync.client.signIn(), error => {
        if (error.code === 'auth/popup-closed-by-user') return '已取消登入。';
        if (error.code === 'auth/popup-blocked') return '請允許登入彈出視窗，或用一般瀏覽器開啟網站。';
        return 'Google 登入失敗，請確認連線及登入網域設定。';
    });
    $('account-sign-out').onclick = () => runAccountAction(() => accountSync.client.signOut(), () => '登出失敗，請重試。');
    $('account-retry').onclick = () => watchAccountRecords(accountSync.user);
}

async function initAccountSync() {
    bindAccountControls();
    if (!ATLAS_ACCOUNT_URL) return;
    accountStatus.textContent = '正在載入 Google 登入…';
    try {
        const client = await connectAccount(ATLAS_ACCOUNT_URL);
        // Wait for the stored login before accepting edits in this view.
        client.watchUser(user => {
            accountSync.client = client;
            switchRecordAccount(user);
        }, () => {
            accountStatus.textContent = '無法讀取登入狀態，請重新整理。';
        });
    } catch (error) {
        console.error('無法初始化 Firebase 登入。', error);
        accountStatus.textContent = '無法載入 Google 登入，請確認連線後重新整理。';
    }
}
