// Anhänge zu Bauteilen und Projekten (Pinouts, Schaltpläne, Datenblätter).
// Die Dateien sind zu groß für localStorage: sie liegen in IndexedDB und in Drive je als eigene Datei.
// Am Bauteil steht nur der Verweis: attachments = [{ id, name, type }].
const Attachments = (() => {
    const DB_NAME = 'elektroinventar-files';
    const STORE = 'files';
    const DRIVE_PREFIX = 'elektroinventar-anhang-';
    const MAX_BYTES = 5 * 1024 * 1024; // Obergrenze für den einfachen Drive-Upload
    const MAX_PIXELS = 2400;           // Beschriftungen in Pinouts müssen lesbar bleiben

    let dbPromise = null;
    let current = []; // Anhänge des gerade geöffneten Bauteils
    let viewerUrl = null;

    function db() {
        dbPromise ||= new Promise((resolve, reject) => {
            const open = indexedDB.open(DB_NAME, 1);
            open.onupgradeneeded = () => open.result.createObjectStore(STORE);
            open.onsuccess = () => resolve(open.result);
            open.onerror = () => { dbPromise = null; reject(open.error); };
        });
        return dbPromise;
    }

    async function tx(mode, action) {
        const database = await db();
        return new Promise((resolve, reject) => {
            const transaction = database.transaction(STORE, mode);
            const req = action(transaction.objectStore(STORE));
            transaction.oncomplete = () => resolve(req.result);
            transaction.onerror = transaction.onabort = () => reject(transaction.error);
        });
    }

    const get = id => tx('readonly', store => store.get(id));
    const put = (id, blob) => tx('readwrite', store => store.put(blob, id));

    const referenced = () => [...new Map([...parts, ...projects].flatMap(p => p.attachments || []).map(a => [a.id, a])).values()];

    // Sehr große Fotos verkleinern; PNG mit Transparenz bekommt einen weißen Hintergrund.
    async function shrink(file) {
        if (!file.type.startsWith('image/')) return file;
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, MAX_PIXELS / Math.max(bitmap.width, bitmap.height));
        if (scale === 1 && file.size <= 1.5 * 1024 * 1024) return file;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    }

    // ---------- Bauteil-Dialog ----------
    function setCurrent(list) {
        current = (list || []).map(a => ({ ...a }));
        renderList();
    }

    const getCurrent = () => current.map(a => ({ ...a }));

    function renderList() {
        const container = document.getElementById('attachment-list');
        container.innerHTML = '';
        current.forEach((attachment, index) => {
            const row = document.createElement('div');
            row.className = 'flex items-center gap-2';
            row.innerHTML = `
                <input type="text" aria-label="Name des Anhangs" class="min-w-0 flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm">
                <button type="button" class="att-open px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold">Ansehen</button>
                <button type="button" class="att-remove px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-sm font-bold" aria-label="Anhang entfernen">×</button>`;
            const name = row.querySelector('input');
            name.value = attachment.name;
            name.oninput = () => { attachment.name = name.value; };
            row.querySelector('.att-open').onclick = () => open(attachment.id, attachment.name);
            row.querySelector('.att-remove').onclick = () => { current.splice(index, 1); renderList(); };
            container.appendChild(row);
        });
    }

    // Speichert ausgewählte Bilder und PDFs und gibt die Verweise darauf zurück.
    async function store(files) {
        const saved = [];
        for (const file of files) {
            try {
                if (!file.type.startsWith('image/') && file.type !== 'application/pdf') { showToast('Nur Bilder und PDFs'); continue; }
                const blob = await shrink(file);
                if (blob.size > MAX_BYTES) { showToast(`${file.name} ist größer als 5 MB`); continue; }
                const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
                await put(id, blob);
                saved.push({ id, name: file.name.replace(/\.[^.]+$/, ''), type: blob.type });
            } catch (e) {
                showToast(`${file.name} konnte nicht gespeichert werden`);
            }
        }
        return saved;
    }

    async function add(event) {
        const input = event.target;
        const files = [...input.files];
        input.value = '';
        current.push(...await store(files));
        renderList();
    }

    // ---------- Ansicht ----------
    async function open(id, name) {
        const attachment = referenced().find(a => a.id === id) || current.find(a => a.id === id);
        const blob = await get(id);
        if (!blob) { showToast('Noch nicht auf diesem Gerät, bitte synchronisieren'); DriveSync.sync(); return; }
        close();
        viewerUrl = URL.createObjectURL(blob);
        const title = name || attachment?.name || 'Anhang';
        const isImage = blob.type.startsWith('image/');
        document.getElementById('viewer-title').textContent = title;
        const image = document.getElementById('viewer-image');
        const pdf = document.getElementById('viewer-pdf');
        image.classList.toggle('hidden', !isImage);
        image.style.width = '100%';
        pdf.classList.toggle('hidden', isImage);
        if (isImage) image.src = viewerUrl;
        else { pdf.href = viewerUrl; pdf.download = `${title}.pdf`; }
        document.getElementById('viewer').classList.remove('hidden');
    }

    function zoom() {
        const image = document.getElementById('viewer-image');
        image.style.width = image.style.width === '100%' ? '250%' : '100%';
    }

    function close() {
        document.getElementById('viewer').classList.add('hidden');
        document.getElementById('viewer-image').removeAttribute('src');
        if (viewerUrl) URL.revokeObjectURL(viewerUrl);
        viewerUrl = null;
    }

    // ---------- Drive ----------
    // Lädt fehlende Anhänge hoch und herunter. In Drive wird nichts gelöscht.
    async function sync(request, api, uploadApi) {
        const wanted = referenced();
        if (wanted.length === 0) return;

        const remote = new Map();
        let pageToken = '';
        do {
            const q = encodeURIComponent(`name contains '${DRIVE_PREFIX}' and trashed=false`);
            const list = await request(`${api}?q=${q}&pageSize=1000&fields=nextPageToken,files(id,name)${pageToken ? `&pageToken=${pageToken}` : ''}`);
            list.files.forEach(f => remote.set(f.name, f.id));
            pageToken = list.nextPageToken || '';
        } while (pageToken);

        for (const attachment of wanted) {
            const fileName = DRIVE_PREFIX + attachment.id;
            const local = await get(attachment.id);
            if (local && !remote.has(fileName)) {
                const boundary = 'ei-' + Date.now();
                const body = new Blob([
                    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: fileName, mimeType: local.type })}\r\n`,
                    `--${boundary}\r\nContent-Type: ${local.type}\r\n\r\n`, local, `\r\n--${boundary}--`
                ]);
                await request(`${uploadApi}?uploadType=multipart&fields=id`,
                    { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body });
            } else if (!local && remote.has(fileName)) {
                await put(attachment.id, await request(`${api}/${remote.get(fileName)}?alt=media`, { asBlob: true }));
            }
        }
    }

    // ---------- JSON-Backup ----------
    async function exportFiles() {
        const files = {};
        for (const attachment of referenced()) {
            const blob = await get(attachment.id);
            if (!blob) continue;
            files[attachment.id] = await new Promise(resolve => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.readAsDataURL(blob);
            });
        }
        return files;
    }

    async function importFiles(files) {
        for (const [id, dataUrl] of Object.entries(files || {})) {
            if (typeof dataUrl === 'string' && dataUrl.startsWith('data:')) await put(id, await (await fetch(dataUrl)).blob());
        }
    }

    return { setCurrent, getCurrent, add, store, open, zoom, close, sync, exportFiles, importFiles };
})();
