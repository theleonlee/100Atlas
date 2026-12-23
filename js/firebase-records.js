function cloudRecordFields(data) {
    return {
        status: data?.status ?? 'incomplete',
        date: data?.date ?? '',
        note: data?.note ?? ''
    };
}

async function connectAccount(baseUrl) {
    const sessionKey = '100atlas:account-session';
    const backend = new URL(baseUrl);
    let token = sessionStorage.getItem(sessionKey);
    let notifyUser;
    let refreshRecords;

    function setSession(next) {
        if (next?.token) sessionStorage.setItem(sessionKey, next.token);
        else sessionStorage.removeItem(sessionKey);
        token = next?.token ?? null;
        notifyUser?.(next?.user ?? null);
    }

    async function request(path, {method = 'GET', body, signal, timeoutMs = 12000} = {}) {
        const current = token;
        const headers = {'X-Requested-With': '100ATLAS'};
        if (current) headers.Authorization = `Bearer ${current}`;
        if (body !== undefined) headers['Content-Type'] = 'application/json';
        const timeout = AbortSignal.timeout(timeoutMs);
        const response = await fetch(new URL(path, backend), {
            method, headers, body: JSON.stringify(body), credentials: 'omit',
            signal: signal ? AbortSignal.any([signal, timeout]) : timeout
        });
        if (response.status === 401 && current && token === current) setSession(null);
        if (!response.ok) {
            const error = Error(`Account request failed (${response.status})`);
            if (path === '/records/reset') {
                const detail = await response.json().catch(() => ({}));
                if (['read', 'write'].includes(detail.stage) && Number.isInteger(detail.status)) {
                    error.resetCode = `${detail.stage === 'read' ? 'R' : 'W'}${detail.status}`;
                }
            }
            throw error;
        }
        if (response.status !== 204) return response.json();
    }

    const {googleClientId} = await request('/config');
    await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        const timeout = setTimeout(() => reject(Error('Google sign-in timed out')), 12000);
        script.src = 'https://accounts.google.com/gsi/client';
        script.onload = () => { clearTimeout(timeout); resolve(); };
        script.onerror = () => { clearTimeout(timeout); reject(Error('Google sign-in unavailable')); };
        document.head.append(script);
    });

    return {
        async watchUser(next, error) {
            notifyUser = next;
            if (!token) return next(null);
            try {
                const {user} = await request('/session');
                next(user);
            } catch (failure) {
                if (token) error(failure);
            }
        },
        signIn() {
            return new Promise((resolve, reject) => {
                const client = google.accounts.oauth2.initCodeClient({
                    client_id: googleClientId,
                    scope: 'openid email profile',
                    ux_mode: 'popup',
                    async callback({code}) {
                        try {
                            if (!code) throw Error('Google did not provide a sign-in code');
                            setSession(await request('/session', {method: 'POST', body: {code}}));
                            resolve();
                        } catch (error) { reject(error); }
                    },
                    error_callback({type}) {
                        const error = Error('Google popup did not complete');
                        if (type === 'popup_closed') error.code = 'auth/popup-closed-by-user';
                        if (type === 'popup_failed_to_open') error.code = 'auth/popup-blocked';
                        reject(error);
                    }
                });
                client.requestCode();
            });
        },
        async signOut() {
            try {
                await request('/session', {method: 'DELETE'});
            } finally {
                setSession(null);
            }
        },
        watchRecords(_uid, next, error) {
            const controller = new AbortController();
            let cursor;
            const snapshot = new Map();
            let timer;
            let pending = Promise.resolve();
            const refresh = () => {
                clearTimeout(timer);
                pending = pending.then(async () => {
                    clearTimeout(timer);
                    if (controller.signal.aborted) return;
                    try {
                        const path = cursor ? `/records?since=${encodeURIComponent(cursor)}` : '/records';
                        const {records, cursor: nextCursor} = await request(path, {signal: controller.signal});
                        if (controller.signal.aborted) return;
                        if (!cursor) snapshot.clear();
                        for (const [id, value] of records) snapshot.set(id, value);
                        cursor = nextCursor;
                        next(new Map(snapshot), false);
                        timer = setTimeout(() => { if (!document.hidden) refresh(); }, 30000);
                    } catch (failure) {
                        if (!controller.signal.aborted) error(failure);
                    }
                });
                return pending;
            };
            const refreshWhenVisible = () => { if (!document.hidden) refresh(); };
            document.addEventListener('visibilitychange', refreshWhenVisible);
            refreshRecords = refresh;
            refresh();
            return () => {
                controller.abort();
                clearTimeout(timer);
                document.removeEventListener('visibilitychange', refreshWhenVisible);
                if (refreshRecords === refresh) refreshRecords = null;
            };
        },
        async save(_uid, id, changes) {
            await request(`/records/${encodeURIComponent(id)}`, {method: 'PATCH', body: changes});
            refreshRecords?.();
        },
        async reset() {
            await request('/records/reset', {method: 'POST', timeoutMs: 45000});
        }
    };
}
