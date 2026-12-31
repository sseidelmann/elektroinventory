// QR-Etiketten für Schubladen: drucken und beim Scannen die passende Schublade öffnen.
// Der Link nennt Magazin und Schublade (#f=cab-123/A-1.2), nicht den Inhalt. Der steht immer aktuell in der App.
const Labels = (() => {
    const $ = id => document.getElementById(id);
    let cabinetId = null;
    let skipped = new Set(); // abgewählte Schubladen

    const cabinet = () => cabinets.find(c => c.id === cabinetId) || cabinets.find(c => c.id === activeCabinetId) || cabinets[0];
    const selected = () => getBinCodesForCabinet(cabinet()).filter(code => !skipped.has(code));
    const link = (cabId, code) => `${location.origin}${location.pathname.replace(/index\.html$/, '')}#f=${encodeURIComponent(cabId)}/${encodeURIComponent(code)}`;

    // QR-Code als SVG, damit er in jeder Größe scharf gedruckt wird.
    function svg(text, size) {
        const qr = qrcode(0, 'M');
        qr.addData(text);
        qr.make();
        const count = qr.getModuleCount();
        let path = '';
        for (let row = 0; row < count; row++) {
            for (let col = 0; col < count; col++) {
                if (qr.isDark(row, col)) path += `M${col} ${row}h1v1h-1z`;
            }
        }
        return `<svg viewBox="0 0 ${count} ${count}" width="${size}mm" height="${size}mm" shape-rendering="crispEdges"><path d="${path}" fill="#000"/></svg>`;
    }

    function render() {
        const cab = cabinet();
        if (!cab) return;
        cabinetId = cab.id;
        $('label-cabinet').innerHTML = cabinets.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');
        $('label-cabinet').value = cab.id;
        const codes = getBinCodesForCabinet(cab);
        $('label-bins').style.gridTemplateColumns = `repeat(${cab.cols}, minmax(0, 1fr))`;
        $('label-bins').innerHTML = codes.map(code => {
            const on = !skipped.has(code);
            return `<button type="button" data-code="${escapeHtml(code)}" aria-pressed="${on}" class="py-2 rounded-lg border font-mono text-[11px] font-bold truncate ${on ? 'bg-brand-600 border-brand-600 text-white' : 'border-slate-200 dark:border-slate-700 text-slate-400'}">${escapeHtml(code)}</button>`;
        }).join('');
        const count = selected().length;
        $('label-print').textContent = count === 1 ? '1 QR-Code drucken' : `${count} QR-Codes drucken`;
        $('label-print').disabled = !count;
        $('label-print').classList.toggle('opacity-50', !count);
    }

    function fillSheet() {
        const size = Math.min(60, Math.max(10, Number($('label-size').value.replace(',', '.')) || 15));
        $('label-size').value = size;
        const cab = cabinet();
        $('print-sheet').innerHTML = selected().map(code => `
            <figure>
                <div>${svg(link(cab.id, code), size)}</div>
                <figcaption>${escapeHtml(code)}</figcaption>
            </figure>`).join('');
    }

    function print() {
        if (typeof qrcode !== 'function') { showToast('QR-Bibliothek nicht geladen (offline?)'); return; }
        fillSheet();
        window.print();
    }

    // Aufruf über einen gescannten Code.
    function openFromLink() {
        const match = location.hash.match(/^#f=([^/]+)\/(.+)$/);
        if (!match) return;
        // Adresse aufräumen, damit Neuladen nicht wieder dieselbe Schublade öffnet.
        history.replaceState(history.state, '', location.pathname + location.search);
        let id, code;
        try { [id, code] = [decodeURIComponent(match[1]), decodeURIComponent(match[2])]; } catch { return; }
        const cab = cabinets.find(c => c.id === id);
        // Wurde das Kürzel des Magazins geändert, gilt die Position auf dem alten Etikett weiter.
        if (cab) code = `${cab.prefix}-${code.split('-').pop()}`;
        if (!cab || !getBinCodesForCabinet(cab).includes(code)) { showToast('Schublade nicht gefunden, bitte synchronisieren'); return; }
        closePartModal();
        closePartView();
        jumpToBin(id, code);
        openBinModal(id, code);
    }

    window.addEventListener('DOMContentLoaded', () => {
        $('label-cabinet').onchange = event => { cabinetId = event.target.value; skipped = new Set(); render(); };
        $('label-bins').onclick = event => {
            const code = event.target.closest('[data-code]')?.dataset.code;
            if (!code) return;
            if (!skipped.delete(code)) skipped.add(code);
            render();
        };
        $('label-all').onclick = () => { skipped = new Set(); render(); };
        $('label-none').onclick = () => { skipped = new Set(getBinCodesForCabinet(cabinet())); render(); };
        $('label-used').onclick = () => {
            skipped = new Set(getBinCodesForCabinet(cabinet()).filter(code => !parts.some(p => isInBin(p, cabinetId, code))));
            render();
        };
        $('label-print').onclick = print;
        window.addEventListener('hashchange', openFromLink);
        openFromLink();
    });

    return { render };
})();
