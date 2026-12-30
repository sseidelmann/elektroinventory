// Rechner im Reiter "Tools": LED-Vorwiderstand, Spannungsteiler, Ohm & Leistung.
// Wo ein Widerstand gebraucht wird, wird im eigenen Bestand nachgesehen.
const Calculators = (() => {
    const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
    const E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91];
    const RATINGS = [0.125, 0.25, 0.5, 1, 2, 5];
    // Alle Werte einer Reihe von 1 Ω bis 9,1 MΩ, aufsteigend.
    const series = base => [-1, 0, 1, 2, 3, 4, 5].flatMap(exp => base.map(v => Number((v * 10 ** exp).toPrecision(2))));

    const $ = id => document.getElementById(id);
    const num = id => Number($(id).value.trim().replace(',', '.') || NaN);
    const format = (number, digits = 3) => number.toLocaleString('de-DE', { maximumSignificantDigits: digits });
    const prefixed = (value, unit, steps) => {
        const [factor, prefix] = steps.find(([f]) => Math.abs(value) >= f) || steps[steps.length - 1];
        return `${format(value / factor)} ${prefix}${unit}`;
    };
    const ohm = value => prefixed(value, 'Ω', [[1e6, 'M'], [1e3, 'k'], [1, '']]);
    const volt = value => prefixed(value, 'V', [[1, ''], [1e-3, 'm']]);
    const ampere = value => prefixed(value, 'A', [[1, ''], [1e-3, 'm'], [1e-6, 'µ']]);
    const watt = value => prefixed(value, 'W', [[1, ''], [1e-3, 'm'], [1e-6, 'µ']]);
    const rating = power => {
        const fit = RATINGS.find(r => r >= power * 2);
        return fit ? `${format(fit)} W` : 'über 5 W';
    };

    // "4,7", "4k7", "220Ω", "1M" -> Ohm. Ohne Buchstaben gilt die Einheit des Bauteils.
    function parseOhm(text, unit) {
        const match = String(text).trim().replace(',', '.').match(/^(\d+(?:\.\d+)?)\s*([kKMRΩ]?)\s*(\d*)\s*(?:Ω|Ohm)?$/);
        if (!match) return NaN;
        const [, head, letter, tail] = match;
        const factors = { k: 1e3, K: 1e3, M: 1e6, R: 1, 'Ω': 1 };
        const factor = letter ? factors[letter] : ({ 'kΩ': 1e3, 'MΩ': 1e6 }[unit] || 1);
        return Number(tail && !head.includes('.') ? `${head}.${tail}` : head) * factor;
    }

    // Vorhandene Festwiderstände: je Wert das erste passende Bauteil.
    function stock() {
        const found = new Map();
        parts.filter(p => p.category === 'Widerstand' && p.pkg !== 'Potentiometer' && totalQuantity(p) > 0).forEach(p => {
            splitTags(p.specs?.value || p.spec || '').forEach(tag => {
                const value = parseOhm(tag, p.specs?.unit || 'kΩ');
                if (value > 0 && !found.has(value)) found.set(value, p);
            });
        });
        return found;
    }

    const partButton = (part, text) => `
        <button type="button" data-part="${escapeHtml(part.id)}" class="w-full px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 flex items-center gap-2 text-left text-sm">
            <span class="flex-1 min-w-0"><span class="block font-semibold">${text}</span>
                <span class="block text-[11px] text-slate-500 dark:text-slate-400 truncate">${escapeHtml(part.name)}</span></span>
            <span class="shrink-0 font-mono text-xs font-bold text-brand-700 dark:text-brand-400">${escapeHtml(part.locations[0]?.binCode || '')}</span>
        </button>`;

    const rows = list => `<dl class="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-sm">${list.map(([k, v]) => `
        <div class="flex justify-between gap-3 px-3 py-2"><dt class="shrink-0 text-slate-500 dark:text-slate-400">${k}</dt><dd class="font-mono font-semibold text-right">${v}</dd></div>`).join('')}</dl>`;

    const heading = text => `<h3 class="text-xs font-semibold text-slate-500 dark:text-slate-400">${text}</h3>`;
    const hint = text => `<p class="text-xs text-amber-600 dark:text-amber-400">${text}</p>`;

    const INPUT = 'w-full min-w-0 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700';
    const field = (id, label, value = '') => `
        <label class="block min-w-0"><span class="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">${label}</span>
            <input type="text" inputmode="decimal" id="${id}" value="${value}" class="${INPUT}"></label>`;

    // ---------- LED-Vorwiderstand ----------
    const LEDS = [['Rot', 2.0], ['Gelb', 2.1], ['Grün', 2.2], ['Blau', 3.2], ['Weiß', 3.2], ['IR', 1.35]];

    function ledForm() {
        return `
            <div class="grid grid-cols-2 gap-3">${field('led-supply', 'Versorgung (V)', '5')}
                <label class="block min-w-0"><span class="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">LED-Farbe</span>
                    <select id="led-color" class="${INPUT}">${LEDS.map(([name, v]) => `<option value="${v}">${name}</option>`).join('')}</select></label>
                ${field('led-forward', 'Flussspannung (V)', '2')}${field('led-current', 'Strom (mA)', '10')}
                ${field('led-count', 'LEDs in Reihe', '1')}
            </div>
            <div id="led-result" class="space-y-2" aria-live="polite"></div>`;
    }

    function led() {
        $('led-result').innerHTML = ledResult(num('led-supply'), num('led-forward'), num('led-current') / 1000, num('led-count'));
    }

    function ledResult(supply, forward, current, count) {
        if (!(supply > 0 && forward > 0 && current > 0 && count >= 1)) return hint('Bitte alle Felder ausfüllen.');
        const drop = supply - forward * count;
        if (!(drop > 0)) return hint(`Die Versorgung reicht nicht: ${count} LED(s) brauchen schon ${volt(forward * count)}.`);

        const exact = drop / current;
        // Aufrunden, damit der Strom nie höher als gewünscht wird.
        const norm = series(E12).find(v => v >= exact * 0.999) || exact;
        const flowing = r => drop / r;
        const have = stock();
        const match = [...have.keys()].filter(v => v >= exact * 0.999 && v <= norm * 3).sort((a, b) => a - b)[0];
        const power = drop * flowing(norm);

        return `
            <div class="text-center">
                <div class="text-2xl font-bold font-mono">${ohm(norm)}</div>
                <div class="text-xs text-slate-500 dark:text-slate-400">berechnet ${ohm(exact)}, Normwert E12</div>
            </div>
            ${rows([['Strom damit', ampere(flowing(norm))], ['Verlust am Widerstand', watt(power)], ['Nimm mindestens', rating(power)]])}
            ${heading('Aus deinem Bestand')}
            ${match ? partButton(have.get(match), `${ohm(match)} → ${ampere(flowing(match))}`)
                : '<p class="text-xs text-slate-500">Kein passender Widerstand vorhanden.</p>'}`;
    }

    // Vorwiderstand direkt in der Ansicht einer LED. IR, RGB und WS2812 (mit eigenem Treiber) nicht.
    function sectionFor(part) {
        if (part.category !== 'LED') return '';
        const color = part.specs?.color || '';
        if (color === 'IR' || color === 'RGB' || /(^|[^a-z])ir([^a-z]|$)|infrarot|tsal|ws28/i.test(`${part.name} ${part.pkg}`)) return '';

        const first = text => parseFloat(String(text || '').replace(',', '.'));
        const typical = { Rot: 2, Gelb: 2.1, 'Grün': 2.2, Blau: 3.2, Warmweiß: 3.2, Kaltweiß: 3.2, UV: 3.3 };
        const forward = first(part.specs?.vf) || typical[color] || 2;
        const current = first(part.specs?.if_ma) || 10;
        const input = (name, label, value) => `
            <label class="block min-w-0"><span class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">${label}</span>
                <input type="text" inputmode="decimal" data-led="${name}" value="${format(value)}" class="${INPUT}"></label>`;

        return `<details class="group rounded-2xl border border-slate-200 dark:border-slate-800" data-led-calc>
            <summary class="flex items-center gap-2 px-3.5 py-3 cursor-pointer select-none list-none text-sm font-semibold [&::-webkit-details-marker]:hidden">
                <i data-lucide="lightbulb" class="w-4 h-4 text-brand-500"></i>Vorwiderstand berechnen
                <i data-lucide="chevron-down" class="w-4 h-4 ml-auto text-slate-400 transition-transform group-open:rotate-180"></i>
            </summary>
            <div class="px-3.5 pb-3.5 space-y-3">
                <div class="grid grid-cols-3 gap-2">${input('supply', 'Versorgung (V)', 5)}${input('forward', 'Vf (V)', forward)}${input('current', 'Strom (mA)', current)}</div>
                ${first(part.specs?.vf) ? '' : hint('Keine Flussspannung hinterlegt, Vf ist ein Richtwert.')}
                <div class="space-y-2" data-led-result aria-live="polite">${ledResult(5, forward, current / 1000, 1)}</div>
            </div>
        </details>`;
    }

    // ---------- Spannungsteiler ----------
    function dividerForm() {
        return `
            <div class="grid grid-cols-2 gap-3">${field('div-in', 'Eingang (V)', '5')}${field('div-out', 'Ausgang (V)', '3,3')}
                ${field('div-total', 'R1 + R2 etwa (kΩ)', '10')}
            </div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 font-mono">Eingang — R1 — Ausgang — R2 — GND</p>
            <div id="div-result" class="space-y-2" aria-live="polite"></div>`;
    }

    // Beste Paare aus den Werten: kleinster Fehler zuerst, dann nah an der Wunschsumme.
    function pairs(values, input, target, total) {
        const list = [];
        values.forEach(r1 => values.forEach(r2 => {
            const sum = r1 + r2;
            if (sum < total / 5 || sum > total * 5) return;
            const output = input * r2 / sum;
            list.push({ r1, r2, output, error: (output - target) / target });
        }));
        return list.sort((a, b) => Math.abs(a.error) - Math.abs(b.error) || Math.abs(Math.log((a.r1 + a.r2) / total)) - Math.abs(Math.log((b.r1 + b.r2) / total)))
            .slice(0, 3);
    }

    function divider() {
        const input = num('div-in'), target = num('div-out'), total = num('div-total') * 1000;
        const out = $('div-result');
        if (!(input > 0 && target > 0 && total > 0)) { out.innerHTML = hint('Bitte alle Felder ausfüllen.'); return; }
        if (target >= input) { out.innerHTML = hint('Der Ausgang muss kleiner als der Eingang sein.'); return; }

        const error = p => `${p.error >= 0 ? '+' : '−'}${format(Math.abs(p.error * 100), 2)} %`;
        const card = p => rows([['R1 (oben)', ohm(p.r1)], ['R2 (unten)', ohm(p.r2)], ['Ausgang', `${volt(p.output)} (${error(p)})`]]);
        const have = stock();
        // Nur Paare, die höchstens 10 % danebenliegen.
        const own = pairs([...have.keys()], input, target, total).filter(p => Math.abs(p.error) <= 0.1);

        out.innerHTML = `
            ${heading('Aus deinem Bestand')}
            ${own.length ? own.map(p => `<div class="space-y-1">
                    ${partButton(have.get(p.r1), `R1 = ${ohm(p.r1)}`)}${partButton(have.get(p.r2), `R2 = ${ohm(p.r2)}`)}
                    <div class="text-xs text-right font-mono">Ausgang ${volt(p.output)} (${error(p)})</div>
                </div>`).join('')
                : '<p class="text-xs text-slate-500">Mit deinen Widerständen geht es nicht auf 10 % genau.</p>'}
            ${heading('Mit Normwerten (E24)')}
            ${pairs(series(E24), input, target, total).map(card).join('')}
            ${hint('Nur für Signale, nicht zur Stromversorgung: Unter Last bricht die Spannung ein.')}`;
    }

    // ---------- Ohm & Leistung ----------
    const QUANTITIES = [
        { key: 'u', label: 'Spannung U', units: [['V', 1], ['mV', 1e-3]], show: volt },
        { key: 'i', label: 'Strom I', units: [['mA', 1e-3], ['A', 1]], show: ampere },
        { key: 'r', label: 'Widerstand R', units: [['Ω', 1], ['kΩ', 1e3], ['MΩ', 1e6]], show: ohm },
        { key: 'p', label: 'Leistung P', units: [['W', 1], ['mW', 1e-3]], show: watt }
    ];

    function ohmForm() {
        return `
            <p class="text-xs text-slate-500 dark:text-slate-400">Fülle genau zwei Felder aus.</p>
            ${QUANTITIES.map(q => `
                <div class="flex items-end gap-2">
                    <div class="flex-1 min-w-0">${field(`ohm-${q.key}`, q.label)}</div>
                    <select id="ohm-${q.key}-unit" aria-label="Einheit ${q.label}" class="w-20 px-2 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        ${q.units.map(([name, factor]) => `<option value="${factor}">${name}</option>`).join('')}</select>
                </div>`).join('')}
            <button type="button" id="ohm-reset" class="text-xs font-semibold text-brand-600 dark:text-brand-400">Felder leeren</button>
            <div id="ohm-result" class="space-y-2" aria-live="polite"></div>`;
    }

    function solve({ u, i, r, p }) {
        if (u && i) return { r: u / i, p: u * i };
        if (u && r) return { i: u / r, p: u * u / r };
        if (u && p) return { i: p / u, r: u * u / p };
        if (i && r) return { u: i * r, p: i * i * r };
        if (i && p) return { u: p / i, r: p / (i * i) };
        return { u: Math.sqrt(p * r), i: Math.sqrt(p / r) };
    }

    function ohmLaw() {
        const given = {};
        QUANTITIES.forEach(q => {
            const value = num(`ohm-${q.key}`) * Number($(`ohm-${q.key}-unit`).value);
            if (value > 0) given[q.key] = value;
        });
        const out = $('ohm-result');
        const count = Object.keys(given).length;
        if (count !== 2) { out.innerHTML = count > 2 ? hint('Mehr als zwei Werte: bitte ein Feld leeren.') : ''; return; }

        const result = solve(given);
        const power = given.p || result.p;
        out.innerHTML = rows([
            ...QUANTITIES.filter(q => result[q.key] !== undefined).map(q => [q.label, q.show(result[q.key])]),
            ['Widerstand mind.', rating(power)]
        ]) + '<p class="text-[11px] text-slate-500">Belastbarkeit mit doppelter Reserve.</p>';
    }

    const TOOLS = { led: [ledForm, led], divider: [dividerForm, divider], ohm: [ohmForm, ohmLaw] };
    const render = () => Object.values(TOOLS).forEach(([, calculate]) => calculate());

    // Sofort aufbauen (das Skript steht am Seitenende): render() läuft schon beim App-Start.
    (() => {
        Object.entries(TOOLS).forEach(([name, [form, calculate]]) => {
            const box = $(`tool-${name}`);
            box.innerHTML = form();
            box.oninput = event => {
                // Die Farbe setzt die übliche Flussspannung, sie bleibt änderbar.
                if (event.target.id === 'led-color') $('led-forward').value = format(Number(event.target.value));
                calculate();
            };
            box.onclick = event => {
                const part = event.target.closest('[data-part]');
                if (part) openPartView(part.dataset.part);
                if (event.target.id === 'ohm-reset') {
                    QUANTITIES.forEach(q => { $(`ohm-${q.key}`).value = ''; });
                    calculate();
                }
            };
        });
    })();

    // Die Bauteil-Ansicht wird neu gezeichnet, deshalb hängt der Listener am festen Rahmen.
    $('view-body').addEventListener('input', event => {
        const box = event.target.closest('[data-led-calc]');
        if (!box) return;
        const value = name => Number(box.querySelector(`[data-led=${name}]`).value.trim().replace(',', '.') || NaN);
        box.querySelector('[data-led-result]').innerHTML = ledResult(value('supply'), value('forward'), value('current') / 1000, 1);
    });
    $('view-body').addEventListener('click', event => {
        const part = event.target.closest('[data-led-calc] [data-part]');
        if (part) openPartView(part.dataset.part);
    });

    return { render, sectionFor };
})();
