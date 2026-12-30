// Pinbelegungen für den Reiter "Tools" und die Bauteil-Ansicht.
// Geprüft an: TI LM1117 (SNOS412Q), TI LM340/LM78xx (SNOSBT0L), NodeMCU DevKit V1.0 (Pinplan und Schaltplan).
// Neue Einträge nur mit geprüfter Quelle: ein falsches Pinout kann Bauteile zerstören.
const Pinouts = (() => {
    const text = (x, y, content, extra = '') => `<text x="${x}" y="${y}" text-anchor="middle" fill="currentColor" ${extra}>${content}</text>`;

    // Spannungsregler von vorn: Beschriftung zum Betrachter, Beine nach unten, Pin 1 links.
    function regulator(body, tab, pins) {
        const legs = pins.map((label, i) => {
            const x = 55 + i * 50;
            return `<rect x="${x - 5}" y="88" width="10" height="34" fill="#94a3b8"/>`
                + text(x, 138, i + 1, 'font-size="12" font-weight="700"')
                + text(x, 154, label, 'font-size="12"');
        }).join('');
        const top = body === 'TO-220'
            ? '<rect x="35" y="4" width="140" height="30" rx="4" fill="#cbd5e1"/><circle cx="105" cy="19" r="7" fill="#64748b"/><rect x="35" y="30" width="140" height="60" rx="4" fill="#1e293b"/>'
            : '<rect x="75" y="14" width="60" height="22" fill="#cbd5e1"/><rect x="35" y="34" width="140" height="56" rx="4" fill="#1e293b"/>';
        return `<figure class="flex-1 min-w-[9rem] max-w-[14rem]">
            <svg viewBox="0 0 210 160" class="w-full" role="img" aria-label="${body}: ${pins.map((p, i) => `Pin ${i + 1} ${p}`).join(', ')}">
                ${top}${text(105, 68, body, 'font-size="14" style="fill:#fff"')}${legs}
            </svg>
            <figcaption class="text-center text-[11px] text-slate-500">${tab}</figcaption>
        </figure>`;
    }

    const drawings = figures => `<div class="flex flex-wrap justify-center gap-3">${figures}</div>`;

    const facts = rows => `<dl class="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-xs">${rows.map(([k, v]) => `
        <div class="flex justify-between gap-3 px-3 py-2"><dt class="shrink-0 text-slate-500 dark:text-slate-400">${k}</dt><dd class="font-semibold text-right">${v}</dd></div>`).join('')}</dl>`;

    const warning = content => `<p class="rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs p-3">${content}</p>`;

    // NodeMCU: je Zeile ein Pin links und rechts, Antenne oben, USB unten. [Aufdruck, Funktion]
    const LEFT = [['A0', 'Analog 0–3,3 V'], ['RSV', 'reserviert*'], ['RSV', 'reserviert*'], ['SD3', 'GPIO10'], ['SD2', 'GPIO9'],
        ['SD1', 'Flash'], ['CMD', 'Flash'], ['SD0', 'Flash'], ['CLK', 'Flash'], ['GND', ''], ['3V3', ''], ['EN', 'Enable'], ['RST', 'Reset'], ['GND', ''], ['Vin', '5 V Eingang']];
    const RIGHT = [['D0', 'GPIO16'], ['D1', 'GPIO5 · SCL'], ['D2', 'GPIO4 · SDA'], ['D3', 'GPIO0 · Boot'], ['D4', 'GPIO2 · Boot, LED'],
        ['3V3', ''], ['GND', ''], ['D5', 'GPIO14 · SCK'], ['D6', 'GPIO12 · MISO'], ['D7', 'GPIO13 · MOSI'], ['D8', 'GPIO15 · Boot'],
        ['RX', 'GPIO3'], ['TX', 'GPIO1'], ['GND', ''], ['3V3', '']];

    function pinColor(label) {
        if (label === 'GND') return 'bg-slate-900 text-white dark:bg-black';
        if (label === '3V3' || label === 'Vin') return 'bg-red-600 text-white';
        if (/^D\d$/.test(label)) return 'bg-emerald-600 text-white';
        return 'bg-slate-300 text-slate-900 dark:bg-slate-600 dark:text-white';
    }

    function nodemcu() {
        const pin = label => `<span class="w-9 shrink-0 text-center rounded font-mono font-bold py-0.5 ${pinColor(label)}">${label}</span>`;
        const rows = LEFT.map(([label, info], i) => `
            <div class="flex items-center gap-1.5">
                <span class="flex-1 min-w-0 text-right text-slate-500 dark:text-slate-400">${info}</span>${pin(label)}
                <span class="w-4 self-stretch bg-blue-900"></span>
                ${pin(RIGHT[i][0])}<span class="flex-1 min-w-0 text-slate-500 dark:text-slate-400">${RIGHT[i][1]}</span>
            </div>`).join('');
        return `<div class="text-[11px]">
            <div class="text-center text-slate-500 mb-1">▲ Antenne</div>
            <div class="space-y-0.5">${rows}</div>
            <div class="text-center text-slate-500 mt-1">▼ USB</div>
        </div>`;
    }

    const LIST = [
        {
            id: 'lm1117', name: 'LM1117', sub: 'LDO-Regler',
            match: /1117/,
            render: () => drawings(
                regulator('SOT-223', 'Fahne oben = VOUT (Pin 2)', ['ADJ/GND', 'VOUT', 'VIN'])
                + regulator('TO-220', 'Metallfahne = VOUT (Pin 2)', ['ADJ/GND', 'VOUT', 'VIN']))
                + facts([['Pin 1', 'GND bei Festspannung, ADJ bei einstellbar'], ['Eingang', 'max. 15 V'], ['Dropout', '1,2 V bei 800 mA'],
                    ['Strom', 'bis 800 mA'], ['Am Ausgang', 'mind. 10 µF']])
                + warning('Die Fahne führt die Ausgangsspannung, nicht GND. TO-252 hat dieselbe Reihenfolge. Nachbauten (z. B. AMS1117) im eigenen Datenblatt gegenprüfen.')
        },
        {
            id: '78xx', name: '78xx', sub: 'Festspannungsregler',
            // 78L.. und 78M.. passen bewusst nicht: der 78L.. im TO-92 ist anders belegt.
            match: /(^|[^0-9a-z])(lm|l|mc|ua)?78(05|06|08|09|10|12|15|18|24)/i,
            render: () => drawings(regulator('TO-220', 'Metallfahne = GND (Pin 2)', ['IN', 'GND', 'OUT']))
                + facts([['Ausgang', 'die letzten zwei Ziffern, z. B. 7805 = 5 V'], ['Eingang 7805', 'mind. 7,5 V'], ['Eingang 7812', 'mind. 14,6 V'],
                    ['Eingang maximal', '35 V'], ['Strom', 'bis 1,5 A mit Kühlkörper'], ['Kondensatoren', '0,22 µF am Eingang, 0,1 µF am Ausgang']])
                + warning('Gilt nicht für 78Lxx (kleines TO-92-Gehäuse) und 79xx (negative Spannung): beide sind anders belegt.')
        },
        {
            id: 'nodemcu', name: 'NodeMCU', sub: 'ESP8266',
            match: /node\s*-?mcu/i,
            render: () => nodemcu()
                + facts([['Logikpegel', '3,3 V'], ['Beim Booten', 'D3 und D4 nicht auf GND ziehen, D8 nicht auf 3V3'], ['D0', 'kein PWM, I²C oder Interrupt'],
                    ['SD0–SD3, CMD, CLK', 'hängen am Flash, frei lassen']])
                + warning('* Beim LoLin V3 liegen statt der beiden RSV-Pins oft GND und VU (USB-Spannung). Vor dem Anschließen nachmessen.')
        }
    ];

    const forPart = part => LIST.find(p => p.match.test(part.name));
    const stock = pinout => parts.filter(p => forPart(p) === pinout);

    let selected = null;

    // Ausklappbarer Abschnitt für die Bauteil-Ansicht.
    function sectionFor(part) {
        const pinout = forPart(part);
        if (!pinout) return '';
        return `<details class="group rounded-2xl border border-slate-200 dark:border-slate-800">
            <summary class="flex items-center gap-2 px-3.5 py-3 cursor-pointer select-none list-none text-sm font-semibold [&::-webkit-details-marker]:hidden">
                <i data-lucide="cpu" class="w-4 h-4 text-brand-500"></i>Pinout ${pinout.name}
                <i data-lucide="chevron-down" class="w-4 h-4 ml-auto text-slate-400 transition-transform group-open:rotate-180"></i>
            </summary>
            <div class="px-3.5 pb-3.5 space-y-3">${pinout.render()}</div>
        </details>`;
    }

    // Auswahl im Reiter "Tools": Vorhandenes zuerst.
    function render() {
        const sorted = [...LIST].sort((a, b) => (stock(b).length > 0) - (stock(a).length > 0));
        const current = LIST.find(p => p.id === selected) || sorted[0];
        selected = current.id;

        document.getElementById('pin-choices').innerHTML = sorted.map(p => `
            <button type="button" data-pinout="${p.id}" aria-pressed="${p === current}" class="px-3 py-2 rounded-xl text-left ${p === current ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}">
                <span class="block text-sm font-bold">${p.name}</span>
                <span class="block text-[11px] opacity-80">${p.sub}${stock(p).length ? ' · im Bestand' : ''}</span>
            </button>`).join('');

        document.getElementById('pin-stock').innerHTML = stock(current).map(p => `
            <button type="button" data-part="${escapeHtml(p.id)}" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center gap-2 text-left text-sm">
                <span class="flex-1 min-w-0 truncate font-semibold">${escapeHtml(p.name)}</span>
                <span class="shrink-0 font-mono text-xs font-bold text-brand-700 dark:text-brand-400">${escapeHtml(p.locations[0]?.binCode || '')}</span>
            </button>`).join('');

        document.getElementById('pin-view').innerHTML = current.render();
    }

    window.addEventListener('DOMContentLoaded', () => {
        document.getElementById('pin-choices').onclick = event => {
            const button = event.target.closest('[data-pinout]');
            if (!button) return;
            selected = button.dataset.pinout;
            render();
        };
        document.getElementById('pin-stock').onclick = event => {
            const button = event.target.closest('[data-part]');
            if (button) openPartView(button.dataset.part);
        };
    });

    return { render, sectionFor };
})();
