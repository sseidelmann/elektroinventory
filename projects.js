// Projekte im Reiter "Tools": Stücklisten, die ihre Teile reservieren, bis sie abgeschlossen oder gelöscht sind.
// Projekt = { id, name, notes, done, consumed, items: [{ partId, name, quantity }], attachments }.
// Ein Eintrag ohne (noch vorhandenes) Bauteil zählt als fehlend.
const Projects = (() => {
    const $ = id => document.getElementById(id);
    const INPUT = 'w-full px-3.5 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm';
    const BUTTON = 'w-full px-3.5 py-3 rounded-xl text-sm font-semibold';
    let openId = null;
    let finishing = false; // Auswahl "mit oder ohne Abziehen" ist aufgeklappt

    const current = () => projects.find(p => p.id === openId);
    const partOf = item => parts.find(p => p.id === item.partId);

    // Menge, die offene Projekte von einem Bauteil beanspruchen. "before": nur die älteren davon.
    function reserved(partId, before = null) {
        let sum = 0;
        for (const project of projects) {
            if (project === before) break;
            if (project.done) continue;
            project.items.forEach(i => { if (i.partId === partId) sum += i.quantity; });
        }
        return sum;
    }

    // Reicht es nicht für alle, bekommt das ältere Projekt die Teile zuerst.
    function missing(project, item) {
        const part = partOf(item);
        const free = part ? Math.max(0, totalQuantity(part) - reserved(part.id, project)) : 0;
        return Math.max(0, item.quantity - free);
    }

    function status(project) {
        if (project.done) return ['Abgeschlossen', 'text-slate-500'];
        if (!project.items.length) return ['Noch keine Teile', 'text-slate-500'];
        const short = project.items.filter(i => missing(project, i) > 0).length;
        return short ? [`${short} ${short === 1 ? 'Teil fehlt' : 'Teile fehlen'}`, 'text-amber-600 dark:text-amber-400']
            : ['Alles da', 'text-emerald-600 dark:text-emerald-400'];
    }

    function commit() {
        saveData();
        renderAll();
    }

    // ---------- Liste ----------
    function renderList() {
        const sorted = [...projects].sort((a, b) => Number(a.done) - Number(b.done));
        $('project-list').innerHTML = sorted.map(project => {
            const [text, color] = status(project);
            return `<button type="button" data-project="${escapeHtml(project.id)}" class="w-full p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-left ${project.done ? 'opacity-60' : ''}">
                <span class="block text-sm font-bold break-words">${escapeHtml(project.name)}</span>
                <span class="block text-xs font-semibold ${color}">${text}</span>
            </button>`;
        }).join('') || '<p class="text-xs text-slate-500">Noch keine Projekte angelegt.</p>';
    }

    // ---------- Projekt ----------
    function itemRow(project, item, index) {
        const part = partOf(item);
        const short = project.done ? 0 : missing(project, item);
        const bins = part ? part.locations.map(l => l.binCode).join(', ') : '';
        const elsewhere = part && !project.done ? reserved(part.id) - project.items.filter(i => i.partId === part.id).reduce((s, i) => s + i.quantity, 0) : 0;
        const info = project.done ? bins
            : !part ? 'Nicht im Bestand'
            : `${bins} · ${totalQuantity(part)} da${elsewhere ? ` · ${elsewhere} in anderen Projekten` : ''}`;
        const step = (delta, label, icon) => `<button type="button" data-step="${delta}" data-index="${index}" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center" aria-label="${label}"><i data-lucide="${icon}" class="w-4 h-4"></i></button>`;
        return `<div class="flex items-center gap-2 p-2.5 rounded-2xl border ${short ? 'border-amber-300 dark:border-amber-700/80' : 'border-slate-200 dark:border-slate-700'}">
            <button type="button" ${part ? `data-part="${escapeHtml(part.id)}"` : 'disabled'} class="flex-1 min-w-0 text-left">
                <span class="block text-sm font-semibold truncate">${escapeHtml(part?.name || item.name)}</span>
                <span class="block text-[11px] text-slate-500 dark:text-slate-400">${escapeHtml(info)}</span>
                ${short ? `<span class="block text-[11px] font-bold text-amber-600 dark:text-amber-400">${short} fehlen</span>` : ''}
            </button>
            ${project.done ? `<span class="shrink-0 text-sm font-bold">${item.quantity}×</span>` : `
                ${step(-1, 'Weniger', 'minus')}<span class="w-7 text-center text-sm font-bold">${item.quantity}</span>${step(1, 'Mehr', 'plus')}
                <button type="button" data-remove="${index}" class="w-8 h-8 text-slate-400 flex items-center justify-center" aria-label="Aus Projekt entfernen"><i data-lucide="x" class="w-4 h-4"></i></button>`}
        </div>`;
    }

    function renderResults() {
        const text = $('project-search').value.trim();
        const query = text.toLowerCase();
        const hits = !query ? [] : parts.filter(p =>
            `${p.name} ${p.category} ${p.spec || ''} ${Object.values(p.specs || {}).join(' ')}`.toLowerCase().includes(query)).slice(0, 8);
        $('project-results').innerHTML = !query ? '' : hits.map(p => `
            <button type="button" data-add="${escapeHtml(p.id)}" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-left flex justify-between gap-2">
                <span class="min-w-0 text-sm font-semibold truncate">${escapeHtml(p.name)}</span>
                <span class="shrink-0 text-xs text-slate-500">${Math.max(0, totalQuantity(p) - reserved(p.id))} frei</span>
            </button>`).join('') + `
            <button type="button" data-add="" class="w-full px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-left text-sm break-words">
                „${escapeHtml(text)}“ als fehlendes Teil hinzufügen
            </button>`;
    }

    function renderFiles(project) {
        // Nicht neu zeichnen, während ein Name getippt wird.
        if ($('project-files').contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
        $('project-files').innerHTML = (project.attachments || []).map((a, i) => `
            <div class="flex items-center gap-2">
                <input type="text" data-rename="${i}" value="${escapeHtml(a.name || '')}" aria-label="Name des Anhangs" class="min-w-0 flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm">
                <button type="button" data-file="${escapeHtml(a.id)}" class="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold">Ansehen</button>
                <button type="button" data-unfile="${i}" class="w-8 h-8 text-slate-400 flex items-center justify-center" aria-label="Anhang entfernen"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>`).join('');
    }

    async function addFiles(event) {
        const id = openId;
        const files = [...event.target.files];
        event.target.value = '';
        const saved = await Attachments.store(files);
        // Während des Speicherns kann ein Sync die Liste ersetzt haben.
        const project = projects.find(p => p.id === id);
        if (!project || !saved.length) return;
        project.attachments = [...(project.attachments || []), ...saved];
        commit();
    }

    function renderActions(project) {
        const plain = `${BUTTON} bg-slate-100 dark:bg-slate-800`;
        const main = `${BUTTON} bg-brand-600 text-white`;
        let html;
        if (project.done) {
            html = project.consumed
                ? '<p class="text-xs text-slate-500">Die Teile wurden vom Bestand abgezogen.</p>'
                : `<button type="button" data-action="reopen" class="${plain}">Wieder öffnen und Teile reservieren</button>`;
        } else if (finishing) {
            html = `<p class="text-xs text-slate-500">Die Reservierung endet. Sind die Teile verbaut? Dann werden sie vom Bestand abgezogen, höchstens so viele, wie da sind. Das lässt sich nicht rückgängig machen.</p>
                <button type="button" data-action="consume" class="${main}">Abschließen und Teile abziehen</button>
                <button type="button" data-action="release" class="${plain}">Abschließen, Bestand behalten</button>
                <button type="button" data-action="cancel" class="${plain}">Abbrechen</button>`;
        } else {
            html = `<button type="button" data-action="finish" class="${main}">Projekt abschließen</button>`;
        }
        $('project-actions').innerHTML = html + `<button type="button" data-action="delete" class="${BUTTON} text-rose-600">Projekt löschen</button>`;
    }

    function renderDetail() {
        const project = current();
        if (!project) return;
        // Nicht überschreiben, während darin getippt wird.
        if (document.activeElement !== $('project-name')) $('project-name').value = project.name;
        if (document.activeElement !== $('project-notes')) $('project-notes').value = project.notes || '';
        $('project-items').innerHTML = project.items.map((item, i) => itemRow(project, item, i)).join('')
            || '<p class="text-xs text-slate-500">Noch keine Teile. Suche unten nach einem Bauteil.</p>';
        $('project-add').classList.toggle('hidden', project.done);
        renderResults();
        renderFiles(project);
        renderActions(project);
    }

    function render() {
        if (openId && !current()) showList();
        renderList();
        renderDetail();
    }

    function showList() {
        openId = null;
        finishing = false;
        $('project-detail').classList.add('hidden');
        $('project-index').classList.remove('hidden');
        ToolNav.header('Projekte', 'Tools');
    }

    function show(id) {
        openId = id;
        finishing = false;
        $('project-search').value = '';
        $('project-index').classList.add('hidden');
        $('project-detail').classList.remove('hidden');
        ToolNav.header('Projekt', 'Projekte');
        render();
        lucide.createIcons();
        window.scrollTo(0, 0);
    }

    function addItem(partId) {
        const project = current();
        const text = $('project-search').value.trim();
        const part = parts.find(p => p.id === partId);
        if (!part && !text) return;
        const name = part ? part.name : text;
        const twin = project.items.find(i => part ? i.partId === part.id : !i.partId && i.name.toLowerCase() === name.toLowerCase());
        if (twin) twin.quantity++;
        else project.items.push({ partId: part?.id || '', name, quantity: 1 });
        $('project-search').value = '';
        commit();
    }

    function consume(project) {
        project.items.forEach(item => {
            let need = item.quantity;
            partOf(item)?.locations.forEach(l => {
                const take = Math.min(need, Number(l.quantity));
                l.quantity = Number(l.quantity) - take;
                need -= take;
            });
        });
    }

    const ACTIONS = {
        finish: () => { finishing = true; render(); },
        cancel: () => { finishing = false; render(); },
        consume: project => { consume(project); Object.assign(project, { done: true, consumed: true }); finishing = false; commit(); },
        release: project => { project.done = true; finishing = false; commit(); },
        reopen: project => { project.done = false; commit(); },
        delete: project => openConfirmModal('Projekt löschen?', `„${project.name}“ wird entfernt, die reservierten Teile werden wieder frei.`, () => {
            projects = projects.filter(p => p.id !== project.id);
            showList();
            commit();
        })
    };

    // Abschnitt in der Bauteil-Ansicht: wer hat das Teil reserviert?
    function sectionFor(part) {
        const users = projects.filter(p => !p.done && p.items.some(i => i.partId === part.id));
        if (!users.length) return '';
        const sum = reserved(part.id);
        return `<div><h3 class="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">Reserviert: ${sum} · frei: ${Math.max(0, totalQuantity(part) - sum)}</h3>
            <div class="space-y-2">${users.map(project => `
                <button type="button" data-open-project="${escapeHtml(project.id)}" onclick="Projects.openFromPart(this.dataset.openProject)" class="w-full px-3.5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center gap-2 text-left">
                    <i data-lucide="clipboard-list" class="w-4 h-4 shrink-0 text-brand-500"></i>
                    <span class="flex-1 min-w-0 text-sm font-semibold truncate">${escapeHtml(project.name)}</span>
                    <span class="shrink-0 text-xs font-bold">${project.items.filter(i => i.partId === part.id).reduce((s, i) => s + i.quantity, 0)}×</span>
                </button>`).join('')}</div></div>`;
    }

    function openFromPart(id) {
        closePartView();
        closeBinModal();
        switchTab('tools');
        ToolNav.open('projects');
        show(id);
    }

    window.addEventListener('DOMContentLoaded', () => {
        $('project-new').onsubmit = event => {
            event.preventDefault();
            const name = $('project-new-name').value.trim();
            if (!name) return;
            const id = `pr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
            projects.push({ id, name, notes: '', done: false, items: [] });
            $('project-new-name').value = '';
            commit();
            show(id);
        };
        $('project-list').onclick = event => {
            const button = event.target.closest('[data-project]');
            if (button) show(button.dataset.project);
        };
        $('project-name').onchange = event => {
            const name = event.target.value.trim();
            if (name) current().name = name;
            else event.target.value = current().name;
            commit();
        };
        $('project-notes').onchange = event => { current().notes = event.target.value; commit(); };
        $('project-search').oninput = renderResults;
        $('project-file').onchange = addFiles;
        $('project-files').onchange = event => {
            const attachment = current()?.attachments[event.target.dataset.rename];
            if (!attachment) return;
            attachment.name = event.target.value.trim() || attachment.name;
            event.target.value = attachment.name;
            commit();
        };
        $('project-detail').onclick = event => {
            const project = current();
            const button = event.target.closest('button');
            if (!project || !button) return;
            const { part, add, step, remove, index, action, file, unfile } = button.dataset;
            if (file) Attachments.open(file);
            else if (unfile !== undefined) {
                openConfirmModal('Anhang entfernen?', 'Er wird aus dem Projekt genommen.', () => {
                    project.attachments.splice(Number(unfile), 1);
                    commit();
                });
            } else if (part) openPartView(part);
            else if (add !== undefined) addItem(add);
            else if (step) {
                const item = project.items[index];
                item.quantity = Math.max(1, item.quantity + Number(step));
                commit();
            } else if (remove !== undefined) {
                project.items.splice(Number(remove), 1);
                commit();
            } else if (action) {
                ACTIONS[action](project);
                lucide.createIcons();
            }
        };
    });

    return { render, show, showList, showingDetail: () => openId !== null, sectionFor, reserved, openFromPart };
})();
