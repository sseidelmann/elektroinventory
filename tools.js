// Werkzeuge im Reiter "Tools". Bisher: Farbringe von Widerständen (nach IEC 60062).
const ResistorTool = (() => {
    // digit: Ziffernring, exp: Multiplikator als Zehnerpotenz, tol: Toleranz in %, tk: Temperaturkoeffizient in ppm/K
    const COLORS = [
        { name: 'Schwarz', hex: '#111111', digit: 0, exp: 0 },
        { name: 'Braun', hex: '#8b4513', digit: 1, exp: 1, tol: 1, tk: 100 },
        { name: 'Rot', hex: '#dc2626', digit: 2, exp: 2, tol: 2, tk: 50 },
        { name: 'Orange', hex: '#f97316', digit: 3, exp: 3, tk: 15 },
        { name: 'Gelb', hex: '#facc15', digit: 4, exp: 4, tk: 25 },
        { name: 'Grün', hex: '#16a34a', digit: 5, exp: 5, tol: 0.5 },
        { name: 'Blau', hex: '#2563eb', digit: 6, exp: 6, tol: 0.25, tk: 10 },
        { name: 'Violett', hex: '#7c3aed', digit: 7, exp: 7, tol: 0.1, tk: 5 },
        { name: 'Grau', hex: '#9ca3af', digit: 8, exp: 8, tol: 0.05 },
        { name: 'Weiß', hex: '#f8fafc', digit: 9, exp: 9 },
        { name: 'Gold', hex: '#d4af37', exp: -1, tol: 5 },
        { name: 'Silber', hex: '#c0c0c0', exp: -2, tol: 10 }
    ];
    const byName = name => COLORS.find(c => c.name === name);

    // Welche Bedeutung jeder Ring je nach Ringzahl hat.
    const LAYOUT = {
        4: ['digit', 'digit', 'exp', 'tol'],
        5: ['digit', 'digit', 'digit', 'exp', 'tol'],
        6: ['digit', 'digit', 'digit', 'exp', 'tol', 'tk']
    };
    const LABELS = { digit: 'Ziffer', exp: 'Multiplikator', tol: 'Toleranz', tk: 'Temperaturkoeffizient' };

    let count = 4;
    // Je Ringart gemerkt, damit die Wahl beim Wechsel der Ringzahl erhalten bleibt. Start: 4,7 kΩ ±5 %.
    const chosen = { digits: ['Gelb', 'Violett', 'Schwarz'], exp: 'Rot', tol: 'Gold', tk: 'Braun' };

    const bandColor = (kind, index) => byName(kind === 'digit' ? chosen.digits[index] : chosen[kind]);

    const format = (number, digits = 3) => number.toLocaleString('de-DE', { maximumSignificantDigits: digits });

    function formatOhm(ohm) {
        const [factor, unit] = [[1e9, 'GΩ'], [1e6, 'MΩ'], [1e3, 'kΩ']].find(([f]) => ohm >= f) || [1, 'Ω'];
        return `${format(ohm / factor, 4)} ${unit}`;
    }

    function value() {
        const digits = chosen.digits.slice(0, count === 4 ? 2 : 3).reduce((n, name) => n * 10 + byName(name).digit, 0);
        const exp = byName(chosen.exp).exp;
        // Durch 100 teilen statt mit 0,01 multiplizieren, sonst entstehen Rundungsreste.
        return exp < 0 ? digits / 10 ** -exp : digits * 10 ** exp;
    }

    // Wert -> Ringe. Liefert false, wenn er mit dieser Ringzahl nicht darstellbar ist.
    function setValue(ohm) {
        const places = count === 4 ? 2 : 3;
        if (!(ohm > 0)) return false;
        let exp = Math.floor(Math.log10(ohm)) - (places - 1);
        let mantissa = Math.round(ohm / 10 ** exp);
        if (mantissa >= 10 ** places) { mantissa = Math.round(mantissa / 10); exp++; }
        // Sehr kleine Werte: führende Nullen statt eines kleineren Multiplikators.
        if (exp < -2) { mantissa = Math.round(ohm * 100); exp = -2; }
        if (exp > 9 || mantissa === 0) return false;
        const digits = String(mantissa).padStart(places, '0').split('').map(Number);
        digits.forEach((d, i) => { chosen.digits[i] = COLORS.find(c => c.digit === d).name; });
        chosen.exp = COLORS.find(c => c.exp === exp).name;
        return true;
    }

    function meaning(kind, color) {
        if (kind === 'digit') return String(color.digit);
        if (kind === 'exp') return `× ${color.exp < 0 ? format(10 ** color.exp) : formatOhm(10 ** color.exp).replace(' Ω', '').replace('Ω', '')}`;
        return kind === 'tol' ? `± ${format(color.tol)} %` : `${color.tk} ppm/K`;
    }

    function render() {
        const layout = LAYOUT[count];
        document.querySelectorAll('[data-bands]').forEach(button => {
            const active = Number(button.dataset.bands) === count;
            button.classList.toggle('bg-brand-600', active);
            button.classList.toggle('text-white', active);
            button.classList.toggle('bg-slate-100', !active);
            button.classList.toggle('dark:bg-slate-800', !active);
        });

        document.getElementById('res-bands').innerHTML = layout.map((kind, i) => {
            // Toleranz und Temperaturkoeffizient sitzen abgesetzt am rechten Ende.
            const gap = kind === 'tol' ? 'margin-left:auto' : '';
            return `<div style="background:${bandColor(kind, i).hex};${gap}" class="w-4 h-full shrink-0 ring-1 ring-black/20"></div>`;
        }).join('');

        const tolerance = byName(chosen.tol).tol;
        const ohm = value();
        document.getElementById('res-result').textContent = `${formatOhm(ohm)} ± ${format(tolerance)} %`;
        document.getElementById('res-range').textContent =
            `${formatOhm(ohm * (1 - tolerance / 100))} bis ${formatOhm(ohm * (1 + tolerance / 100))}`
            + (count === 6 ? ` • ${byName(chosen.tk).tk} ppm/K` : '');

        document.getElementById('res-pickers').innerHTML = layout.map((kind, i) => {
            const current = bandColor(kind, i);
            // Ein führender Ring ist nie schwarz.
            const options = COLORS.filter(c => c[kind] !== undefined && !(kind === 'digit' && i === 0 && c.digit === 0));
            return `<div>
                <div class="text-xs mb-1.5"><span class="font-semibold">Ring ${i + 1}: ${LABELS[kind]}</span>
                    <span class="text-slate-500 dark:text-slate-400">${current.name} (${meaning(kind, current)})</span></div>
                <div class="flex flex-wrap gap-1.5">${options.map(c => `
                    <button type="button" data-kind="${kind}" data-index="${i}" data-color="${c.name}" style="background:${c.hex}"
                        aria-label="Ring ${i + 1}: ${c.name}" aria-pressed="${c === current}" title="${c.name}"
                        class="w-9 h-9 rounded-full border border-black/20 dark:border-white/20 ${c === current ? 'ring-2 ring-offset-2 ring-brand-500 dark:ring-offset-slate-900' : ''}"></button>`).join('')}
                </div>
            </div>`;
        }).join('');
    }

    function fromInput() {
        const note = document.getElementById('res-note');
        const text = document.getElementById('res-input').value.trim().replace(',', '.');
        note.textContent = '';
        if (!text) return;
        const ohm = Number(text) * Number(document.getElementById('res-unit').value);
        if (!setValue(ohm)) { note.textContent = 'Dieser Wert lässt sich nicht mit Farbringen darstellen.'; return; }
        if (Math.abs(value() - ohm) > ohm * 1e-9) note.textContent = `Gerundet: mit ${count} Ringen geht nur ${formatOhm(value())}.`;
        render();
    }

    function init() {
        document.querySelectorAll('[data-bands]').forEach(button => {
            button.onclick = () => {
                count = Number(button.dataset.bands);
                // Kommen Ziffern dazu oder fallen weg, soll ein eingegebener Wert gleich bleiben.
                document.getElementById('res-note').textContent = '';
                if (document.getElementById('res-input').value.trim()) fromInput();
                render();
            };
        });
        document.getElementById('res-pickers').onclick = event => {
            const button = event.target.closest('[data-color]');
            if (!button) return;
            const { kind, index, color } = button.dataset;
            if (kind === 'digit') chosen.digits[index] = color;
            else chosen[kind] = color;
            // Die Eingabe passt jetzt nicht mehr zu den Ringen.
            document.getElementById('res-input').value = '';
            document.getElementById('res-note').textContent = '';
            render();
        };
        document.getElementById('res-input').oninput = fromInput;
        document.getElementById('res-unit').onchange = fromInput;
        render();
    }

    window.addEventListener('DOMContentLoaded', init);
    return { setValue, value };
})();

// Navigation im Reiter "Tools": Menü -> Werkzeug -> (bei Pinouts) Detail.
const ToolNav = (() => {
    const TITLES = { projects: 'Projekte', formulas: 'Formelsammlung', labels: 'QR-Etiketten', resistor: 'Widerstands-Farbringe', led: 'LED-Vorwiderstand', divider: 'Spannungsteiler', ohm: 'Ohm & Leistung', pinouts: 'Pinouts' };
    let current = null;
    const show = (id, visible) => document.getElementById(id).classList.toggle('hidden', !visible);

    function header(title, back) {
        document.getElementById('tool-title').textContent = title;
        document.getElementById('tool-back-label').textContent = back;
    }

    function open(tool) {
        current = tool;
        show('tool-menu', false);
        show('tool-page', true);
        Object.keys(TITLES).forEach(name => show(`tool-${name}`, name === tool));
        header(TITLES[tool], 'Tools');
        Calculators.render();
        Labels.render();
        window.scrollTo(0, 0);
    }

    function home() {
        Pinouts.showList();
        Projects.showList();
        current = null;
        show('tool-page', false);
        show('tool-menu', true);
    }

    window.addEventListener('DOMContentLoaded', () => {
        document.getElementById('tool-menu').onclick = event => {
            const button = event.target.closest('[data-tool]');
            if (button) open(button.dataset.tool);
        };
        document.getElementById('tool-back').onclick = () => {
            if (current === 'pinouts' && Pinouts.showingDetail()) Pinouts.showList();
            else if (current === 'projects' && Projects.showingDetail()) Projects.showList();
            else home();
        };
    });

    return { open, home, header };
})();
