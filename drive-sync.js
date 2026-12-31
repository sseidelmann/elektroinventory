// Synchronisiert Magazine und Bauteile mit der Datei "elektroinventar.json" in Google Drive.
// localStorage bleibt der Arbeitsspeicher, die App funktioniert damit auch offline.
const DriveSync = (() => {
    const FILE_NAME = 'elektroinventar.json';
    const SCOPE = 'https://www.googleapis.com/auth/drive.file'; // nur Dateien, die diese App angelegt hat
    const API = 'https://www.googleapis.com/drive/v3/files';
    const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
    const KEY_STATE = 'elektroinventar_sync_v1';
    const KEY_TOKEN = 'elektroinventar_token_v1';
    const KEY_BACKUP = 'elektroinventar_conflict_backup_v1';

    // localRev zählt lokale Änderungen, syncedRev ist der zuletzt hochgeladene Stand.
    const loadState = () => ({ connected: false, fileId: null, md5: null, localRev: 0, syncedRev: 0, lastSync: null,
        ...JSON.parse(localStorage.getItem(KEY_STATE) || '{}') });
    const patchState = patch => localStorage.setItem(KEY_STATE, JSON.stringify({ ...loadState(), ...patch }));

    let tokenClient = null;
    let gisPromise = null;
    let running = null;
    let timer = null;
    let autoTried = false;

    const clientId = () => (window.GOOGLE_CLIENT_ID || '').trim();

    function getToken() {
        const t = JSON.parse(localStorage.getItem(KEY_TOKEN) || 'null');
        return t && t.expires > Date.now() ? t.value : null;
    }

    function loadGis() {
        if (window.google?.accounts?.oauth2) return Promise.resolve();
        gisPromise ||= new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = 'https://accounts.google.com/gsi/client';
            s.onload = resolve;
            s.onerror = () => { gisPromise = null; s.remove(); reject(new Error('Google-Anmeldung nicht erreichbar (offline?)')); };
            document.head.appendChild(s);
        });
        return gisPromise;
    }

    // Muss direkt aus einem Klick kommen, sonst blockiert der Browser das Anmeldefenster.
    function signIn() {
        if (!clientId()) { showToast('Zuerst die Client-ID in config.js eintragen'); return; }
        if (!window.google?.accounts?.oauth2) {
            loadGis().then(() => showToast('Bereit, bitte noch einmal tippen'), e => showToast(e.message));
            return;
        }
        tokenClient ||= google.accounts.oauth2.initTokenClient({
            client_id: clientId(),
            scope: SCOPE,
            callback: res => {
                if (res.error) { setStatus('error', 'Anmeldung abgebrochen'); return; }
                if (!google.accounts.oauth2.hasGrantedAllScopes(res, SCOPE)) { setStatus('error', 'Drive-Zugriff wurde nicht erlaubt'); return; }
                localStorage.setItem(KEY_TOKEN, JSON.stringify({ value: res.access_token, expires: Date.now() + (res.expires_in - 60) * 1000 }));
                patchState({ connected: true });
                autoTried = false;
                sync();
            },
            error_callback: () => setStatus('error', 'Anmeldefenster wurde geschlossen')
        });
        tokenClient.requestAccessToken({ prompt: '' });
    }

    function disconnect() {
        clearTimeout(timer);
        localStorage.removeItem(KEY_TOKEN);
        patchState({ connected: false, fileId: null, md5: null, lastSync: null });
        setStatus('off');
    }

    async function request(url, options = {}) {
        const token = getToken();
        if (!token) throw Object.assign(new Error('Anmeldung abgelaufen'), { status: 401 });
        const res = await fetch(url, { ...options, cache: 'no-store', headers: { ...options.headers, Authorization: `Bearer ${token}` } });
        if (!res.ok) {
            if (res.status === 401) localStorage.removeItem(KEY_TOKEN);
            throw Object.assign(new Error(`Drive-Fehler ${res.status}`), { status: res.status });
        }
        return options.asBlob ? res.blob() : res.json();
    }

    async function findRemote() {
        const q = encodeURIComponent(`name='${FILE_NAME}' and trashed=false`);
        const list = await request(`${API}?q=${q}&orderBy=modifiedTime desc&fields=files(id,md5Checksum)`);
        return list.files[0] || null;
    }

    async function upload(fileId) {
        const rev = loadState().localRev;
        const content = JSON.stringify({ version: 11, cabinets, parts, packages, projects });
        let result;
        if (fileId) {
            result = await request(`${UPLOAD}/${fileId}?uploadType=media&fields=id,md5Checksum`,
                { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: content });
        } else {
            const boundary = 'ei-' + Date.now();
            const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: FILE_NAME, mimeType: 'application/json' })}\r\n` +
                `--${boundary}\r\nContent-Type: application/json\r\n\r\n${content}\r\n--${boundary}--`;
            result = await request(`${UPLOAD}?uploadType=multipart&fields=id,md5Checksum`,
                { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body });
        }
        patchState({ fileId: result.id, md5: result.md5Checksum, syncedRev: rev });
    }

    function applyRemote(data) {
        cabinets = data.cabinets;
        parts = data.parts;
        packages = data.packages;
        projects = data.projects;
        renderPackageSettings();
        if (!cabinets.some(c => c.id === activeCabinetId)) activeCabinetId = cabinets[0]?.id || 'cab-a';
        saveData(false);
        renderAll();
        if (openBinContext) renderBinModalContent(openBinContext.cabinetId, openBinContext.binCode);
    }

    function askConflict(remote) {
        return new Promise(resolve => {
            const dialog = document.getElementById('conflict-modal');
            document.getElementById('conflict-info').textContent =
                `Dieses Gerät: ${parts.length} Bauteile. Google Drive: ${remote.parts.length} Bauteile.`;
            const choose = choice => { dialog.classList.add('hidden'); dialog.classList.remove('flex'); resolve(choice); };
            document.getElementById('conflict-local').onclick = () => choose('local');
            document.getElementById('conflict-remote').onclick = () => choose('remote');
            dialog.classList.remove('hidden');
            dialog.classList.add('flex');
        });
    }

    async function syncOnce() {
        const state = loadState();
        const remote = await findRemote();
        if (!remote) { await upload(null); return; }

        const dirty = state.localRev !== state.syncedRev;
        const hasLocalData = localStorage.getItem('elektroinventar_parts_v2') !== null;
        if (hasLocalData && remote.id === state.fileId && remote.md5Checksum === state.md5) {
            if (dirty) await upload(remote.id);
            return;
        }

        const data = await request(`${API}/${remote.id}?alt=media`);
        if (!Array.isArray(data.cabinets) || !Array.isArray(data.parts)) throw new Error(`${FILE_NAME} in Drive hat ein ungültiges Format`);
        if (data.version > 11) throw new Error('Drive enthält ein neueres Format, bitte App neu laden');
        data.parts = data.parts.map(normalizePart);
        // Dateien ohne Bauformen (ältere App) lassen die lokale Liste unverändert.
        data.packages = data.packages ? normalizePackages(data.packages) : packages;
        const remoteHasProjects = Array.isArray(data.projects);
        if (!remoteHasProjects) data.projects = projects;

        const same = JSON.stringify([data.cabinets, data.parts, data.packages, data.projects]) === JSON.stringify([cabinets, parts, packages, projects]);
        // Lokal und in Drive wurde geändert: niemals still überschreiben.
        if (!same && loadState().localRev !== loadState().syncedRev) {
            if (await askConflict(data) === 'local') { await upload(remote.id); return; }
            localStorage.setItem(KEY_BACKUP, JSON.stringify({ version: 11, cabinets, parts, packages, projects }));
        }
        if (!same || !hasLocalData) applyRemote(data);
        patchState({ fileId: remote.id, md5: remote.md5Checksum, syncedRev: loadState().localRev });
        // Datei aus einer älteren App: die Projekte dieses Geräts nachtragen.
        if (!remoteHasProjects && projects.length) await upload(remote.id);
    }

    function sync() {
        if (!loadState().connected) return Promise.resolve();
        if (running) return running;
        if (!navigator.onLine) { setStatus('pending', 'Offline, wird später synchronisiert'); return Promise.resolve(); }
        if (!getToken()) { setStatus('pending', 'Zum Synchronisieren antippen'); return Promise.resolve(); }

        setStatus('busy', 'Synchronisiere...');
        running = syncOnce().then(() => Attachments.sync(request, API, UPLOAD)).then(() => {
            patchState({ lastSync: Date.now() });
            setStatus('ok');
            const s = loadState();
            if (s.localRev !== s.syncedRev) schedule();
        }).catch(e => {
            if (e.status === 401) setStatus('pending', 'Zum Synchronisieren antippen');
            else setStatus('error', e.message);
        }).finally(() => { running = null; });
        return running;
    }

    function schedule() {
        clearTimeout(timer);
        timer = setTimeout(sync, 2000);
    }

    function markChanged() {
        patchState({ localRev: loadState().localRev + 1 });
        if (!loadState().connected) return;
        setStatus(getToken() ? 'busy' : 'pending', getToken() ? 'Änderung wird gespeichert...' : 'Zum Synchronisieren antippen');
        schedule();
    }

    function setStatus(kind, message) {
        const state = loadState();
        const dot = { off: 'bg-slate-400', ok: 'bg-emerald-500', busy: 'bg-sky-500 animate-pulse', pending: 'bg-amber-500', error: 'bg-rose-500' }[kind];
        const text = message
            || (kind === 'ok' ? `Synchronisiert um ${new Date(state.lastSync).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr` : 'Nicht verbunden');
        document.getElementById('sync-dot').className = `absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full ${dot}`;
        document.getElementById('sync-button').title = text;
        document.getElementById('sync-status').textContent = text;
        document.getElementById('sync-connect-label').textContent = state.connected ? 'Jetzt synchronisieren' : 'Mit Google Drive verbinden';
        document.getElementById('sync-disconnect').classList.toggle('hidden', !state.connected);
        document.getElementById('sync-backup').classList.toggle('hidden', !localStorage.getItem(KEY_BACKUP));
    }

    // Klick auf Wolke oder Button: synchronisieren, falls nötig vorher anmelden.
    function trigger() {
        if (loadState().connected && getToken()) sync();
        else signIn();
    }

    // Anmeldung abgelaufen: beim ersten Antippen erneuern (das Fenster braucht einen Klick).
    // Höchstens ein Versuch bis zur nächsten erfolgreichen Anmeldung, damit ein Abbruch nicht nervt.
    function renewOnTap(event) {
        if (autoTried || !loadState().connected || getToken() || !navigator.onLine) return;
        if (!window.google?.accounts?.oauth2) { loadGis().catch(() => {}); return; }
        // Wolke und Drive-Buttons melden selbst an; Links und Dateiauswahl öffnen eigene Fenster.
        if (event.target.closest('#sync-button, #sync-connect-label, #sync-disconnect, a, label, input[type=file]')) return;
        autoTried = true;
        signIn();
    }

    function downloadBackup() {
        downloadFile(localStorage.getItem(KEY_BACKUP), 'elektroinventar-konflikt-backup.json', 'application/json');
    }

    function init() {
        const state = loadState();
        setStatus(state.connected ? 'pending' : 'off', state.connected ? 'Zum Synchronisieren antippen' : undefined);
        if (clientId()) loadGis().catch(() => {});
        sync();
        window.addEventListener('online', sync);
        document.addEventListener('click', renewOnTap, true);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });
        if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
    }

    window.addEventListener('DOMContentLoaded', init);
    return { trigger, disconnect, markChanged, sync, downloadBackup };
})();
