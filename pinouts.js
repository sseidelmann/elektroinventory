// Pinbelegungen für den Reiter "Tools" und die Bauteil-Ansicht.
// Geprüft an: TI LM1117 (SNOS412Q), TI LM340/LM78xx (SNOSBT0L),
// NodeMCU DevKit V1.0 (Pinplan und Schaltplan), onsemi BC546–550 (BC550/D) und BC556–558 (BC556B/D),
// Handson Technology L298N-Modul (MDU-1049), Infineon IRFZ44NPbF, IR IRLB8721PbF.
// Neue Einträge nur mit geprüfter Quelle: ein falsches Pinout kann Bauteile zerstören.
const Pinouts = (() => {
    const text = (x, y, content, extra = '') => `<text x="${x}" y="${y}" text-anchor="middle" fill="currentColor" ${extra}>${content}</text>`;

    // Bauteile mit drei Beinen von vorn (beim TO-92 die flache, beschriftete Seite): Beschriftung zum Betrachter, Beine nach unten, Pin 1 links.
    function regulator(body, tab, pins) {
        const legs = pins.map((label, i) => {
            const x = 55 + i * 50;
            return `<rect x="${x - 5}" y="88" width="10" height="34" fill="#94a3b8"/>`
                + text(x, 138, i + 1, 'font-size="12" font-weight="700"')
                + text(x, 154, label, 'font-size="12"');
        }).join('');
        const top = body === 'TO-92'
            ? '<path d="M45 90V40Q45 10 75 10H135Q165 10 165 40V90Z" fill="#1e293b"/>'
            : body === 'TO-220'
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

    function transistor(type, maxima, gain) {
        return drawings(regulator('TO-92', 'flache Seite zu dir', ['Kollektor', 'Basis', 'Emitter']))
            + facts([['Typ', type], ...maxima, ['Verstärkung', gain]])
            + warning('Gilt für BC-Typen im TO-92. Andere Transistoren (z. B. 2N2222, 2N3904) sind oft anders belegt.');
    }

    function mosfet(rows, note) {
        return drawings(regulator('TO-220', 'Metallfahne = Drain (Pin 2)', ['Gate', 'Drain', 'Source']))
            + facts([['Typ', 'N-Kanal-MOSFET'], ...rows])
            + warning(`${note} 10 kΩ von Gate nach Source halten ihn beim Einschalten sicher aus.`);
    }

    // L298N-Modul von oben, Kühlkörper rechts.
    function l298n() {
        const label = (x, y, content, anchor = 'start') => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="currentColor" font-size="12">${content}</text>`;
        const terminal = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#2563eb"/>`;
        const screw = (x, y) => `<circle cx="${x}" cy="${y}" r="7" fill="#cbd5e1"/>`;
        const pins = ['ENA', 'IN1', 'IN2', 'IN3', 'IN4', 'ENB'].map((name, i) => {
            const y = 133 + i * 15;
            return `<rect x="86" y="${y - 5}" width="10" height="10" fill="#facc15"/>` + label(72, y + 4, name, 'end');
        }).join('');
        return `<svg viewBox="0 0 300 260" class="w-full max-w-sm mx-auto" role="img" aria-label="L298N-Modul: oben OUT1 und OUT2, links 5 V, GND und 12 V, darunter ENA, IN1 bis IN4 und ENB, unten OUT3 und OUT4">
            <rect x="80" y="30" width="180" height="200" rx="8" fill="#b91c1c"/>
            <rect x="200" y="70" width="60" height="120" fill="#1e293b"/>
            <text x="230" y="134" text-anchor="middle" font-size="12" style="fill:#fff">L298N</text>
            ${terminal(110, 30, 62, 28)}${screw(126, 44)}${screw(156, 44)}${label(141, 20, 'OUT1 · OUT2', 'middle')}
            ${terminal(80, 45, 28, 78)}${screw(94, 60)}${screw(94, 84)}${screw(94, 108)}
            ${label(72, 64, '+5V', 'end')}${label(72, 88, 'GND', 'end')}${label(72, 112, '+12V', 'end')}
            <rect x="116" y="68" width="10" height="24" fill="#0f172a"/>
            <text x="132" y="84" font-size="11" style="fill:#fff">5V-Jumper</text>
            ${pins}
            ${terminal(110, 202, 62, 28)}${screw(126, 216)}${screw(156, 216)}${label(141, 247, 'OUT3 · OUT4', 'middle')}
        </svg>`;
    }

    const LIST = [
        {
            id: 'lm1117', group: 'Spannungsregler', name: 'LM1117', sub: 'LDO-Regler',
            match: /1117/,
            render: () => drawings(
                regulator('SOT-223', 'Fahne oben = VOUT (Pin 2)', ['ADJ/GND', 'VOUT', 'VIN'])
                + regulator('TO-220', 'Metallfahne = VOUT (Pin 2)', ['ADJ/GND', 'VOUT', 'VIN']))
                + facts([['Pin 1', 'GND bei Festspannung, ADJ bei einstellbar'], ['Eingang', 'max. 15 V'], ['Dropout', '1,2 V bei 800 mA'],
                    ['Strom', 'bis 800 mA'], ['Am Ausgang', 'mind. 10 µF']])
                + warning('Die Fahne führt die Ausgangsspannung, nicht GND. TO-252 hat dieselbe Reihenfolge. Nachbauten (z. B. AMS1117) im eigenen Datenblatt gegenprüfen.')
        },
        {
            id: '78xx', group: 'Spannungsregler', name: '78xx', sub: 'Festspannungsregler',
            // 78L.. und 78M.. passen bewusst nicht: der 78L.. im TO-92 ist anders belegt.
            match: /(^|[^0-9a-z])(lm|l|mc|ua)?78(05|06|08|09|10|12|15|18|24)/i,
            render: () => drawings(regulator('TO-220', 'Metallfahne = GND (Pin 2)', ['IN', 'GND', 'OUT']))
                + facts([['Ausgang', 'die letzten zwei Ziffern, z. B. 7805 = 5 V'], ['Eingang 7805', 'mind. 7,5 V'], ['Eingang 7812', 'mind. 14,6 V'],
                    ['Eingang maximal', '35 V'], ['Strom', 'bis 1,5 A mit Kühlkörper'], ['Kondensatoren', '0,22 µF am Eingang, 0,1 µF am Ausgang']])
                + warning('Gilt nicht für 78Lxx (kleines TO-92-Gehäuse) und 79xx (negative Spannung): beide sind anders belegt.')
        },
        {
            id: 'nodemcu', group: 'Boards & Module', name: 'NodeMCU', sub: 'ESP8266',
            match: /node\s*-?mcu/i,
            render: () => nodemcu()
                + facts([['Logikpegel', '3,3 V'], ['Beim Booten', 'D3 und D4 nicht auf GND ziehen, D8 nicht auf 3V3'], ['D0', 'kein PWM, I²C oder Interrupt'],
                    ['SD0–SD3, CMD, CLK', 'hängen am Flash, frei lassen']])
                + warning('* Beim LoLin V3 liegen statt der beiden RSV-Pins oft GND und VU (USB-Spannung). Vor dem Anschließen nachmessen.')
        },
        {
            id: 'bc547', group: 'Transistoren', name: 'BC547', sub: 'NPN-Transistor',
            match: /bc[\s-]?(546|547|548|549|550)/i,
            render: () => transistor('NPN (BC546–BC550)', [['Spannung CE', 'max. 45 V (BC546: 65 V, BC548/549: 30 V)'], ['Strom', 'max. 100 mA'], ['Verlustleistung', '500 mW']],
                'A: 110–220, B: 200–450, C: 420–800')
        },
        {
            id: 'bc557', group: 'Transistoren', name: 'BC557', sub: 'PNP-Transistor',
            match: /bc[\s-]?(556|557|558)/i,
            render: () => transistor('PNP (BC556–BC558)', [['Spannung CE', 'max. −45 V (BC556: −65 V, BC558: −30 V)'], ['Strom', 'max. −100 mA'], ['Verlustleistung', '625 mW']],
                'je nach Gruppe A, B oder C, 120–800')
        },
        {
            id: 'irfz44n', group: 'Transistoren', name: 'IRFZ44N', sub: 'N-Kanal-MOSFET',
            match: /irf[\s-]?z[\s-]?44/i,
            render: () => mosfet([['Spannung DS', 'max. 55 V'], ['Strom', 'max. 49 A bei 25 °C Gehäuse'], ['RDS(on)', 'max. 17,5 mΩ bei 10 V am Gate'],
                ['Schwellenspannung', '2–4 V'], ['Gate', 'max. ±20 V']],
                'Kein Logic-Level: mit 3,3 V oder 5 V vom Mikrocontroller schaltet er nicht voll durch. Nimm 10 V am Gate.')
        },
        {
            id: 'irlb8721', group: 'Transistoren', name: 'IRLB8721', sub: 'Logic-Level-MOSFET',
            match: /irl[\s-]?b[\s-]?8721/i,
            render: () => mosfet([['Spannung DS', 'max. 30 V'], ['Strom', 'max. 62 A bei 25 °C Gehäuse'], ['RDS(on)', 'max. 8,7 mΩ bei 10 V, 16 mΩ bei 4,5 V'],
                ['Schwellenspannung', '1,35–2,35 V'], ['Gate', 'max. ±20 V']],
                'Für 5 V am Gate gut geeignet. Bei 3,3 V garantiert das Datenblatt keinen Widerstand, dort nur für kleine Ströme einplanen.')
        },
        {
            id: 'l298n', group: 'Boards & Module', name: 'L298N', sub: 'Motortreiber-Modul',
            match: /l[\s-]?298|298[\s-]?n/i,
            render: () => l298n()
                + facts([['+12V', 'Motorspannung, 5–35 V'], ['Strom', 'bis 2 A je Motor (Spitze)'],
                    ['5V-Jumper gesteckt', 'nur bis 12 V Motorspannung; +5V ist dann Ausgang'], ['5V-Jumper gezogen', '5 V an +5V einspeisen'],
                    ['ENA / ENB', 'Jumper drauf: volle Drehzahl; ohne Jumper: PWM'],
                    ['IN1 HIGH, IN2 LOW', 'Motor A vorwärts'], ['IN1 LOW, IN2 HIGH', 'Motor A rückwärts'], ['IN1 = IN2', 'Motor A stoppt'],
                    ['IN3 / IN4', 'ebenso für Motor B']])
                + warning('GND des Moduls immer mit GND des Mikrocontrollers verbinden. Es gibt Varianten: vergleiche mit dem Aufdruck auf deinem Modul.')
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

    // Liste im Reiter "Tools": nach Gruppen, Vorhandenes zuerst.
    function renderList() {
        const query = document.getElementById('pin-search').value.trim().toLowerCase();
        // Auch Varianten finden: "AMS1117" passt über die Namensregel zum LM1117.
        const hits = LIST.filter(p => !query || `${p.name} ${p.sub} ${p.group}`.toLowerCase().includes(query) || p.match.test(query));
        const groups = [...new Set(LIST.map(p => p.group))];

        document.getElementById('pin-list').innerHTML = groups.map(group => {
            const rows = hits.filter(p => p.group === group).sort((a, b) => (stock(b).length > 0) - (stock(a).length > 0));
            if (!rows.length) return '';
            return `<div>
                <h3 class="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">${group}</h3>
                <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">${rows.map(p => `
                    <button type="button" data-pinout="${p.id}" class="w-full px-3.5 py-3 flex items-center gap-2 text-left">
                        <span class="flex-1 min-w-0">
                            <span class="block text-sm font-bold">${p.name}</span>
                            <span class="block text-[11px] text-slate-500 dark:text-slate-400">${p.sub}</span>
                        </span>
                        ${stock(p).length ? '<span class="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">im Bestand</span>' : ''}
                        <span aria-hidden="true" class="text-slate-400">›</span>
                    </button>`).join('')}
                </div>
            </div>`;
        }).join('') || '<p class="text-center text-sm text-slate-400 py-6">Kein passendes Pinout.</p>';
    }

    function renderDetail() {
        const current = LIST.find(p => p.id === selected);
        if (!current) return;
        document.getElementById('pin-stock').innerHTML = stock(current).map(p => `
            <button type="button" data-part="${escapeHtml(p.id)}" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center gap-2 text-left text-sm">
                <span class="flex-1 min-w-0 truncate font-semibold">${escapeHtml(p.name)}</span>
                <span class="shrink-0 font-mono text-xs font-bold text-brand-700 dark:text-brand-400">${escapeHtml(p.locations[0]?.binCode || '')}</span>
            </button>`).join('');
        document.getElementById('pin-view').innerHTML = current.render();
    }

    function render() {
        renderList();
        renderDetail();
    }

    const showingDetail = () => !document.getElementById('pin-detail').classList.contains('hidden');

    function toggle(detail) {
        document.getElementById('pin-detail').classList.toggle('hidden', !detail);
        document.getElementById('pin-index').classList.toggle('hidden', detail);
    }

    function showList() {
        if (!showingDetail()) return;
        selected = null;
        toggle(false);
        ToolNav.header('Pinouts', 'Tools');
        window.scrollTo(0, 0);
    }

    function showDetail(id) {
        selected = id;
        const current = LIST.find(p => p.id === id);
        renderDetail();
        toggle(true);
        ToolNav.header(`${current.name} · ${current.sub}`, 'Pinouts');
        window.scrollTo(0, 0);
    }

    window.addEventListener('DOMContentLoaded', () => {
        document.getElementById('pin-search').oninput = renderList;
        document.getElementById('pin-list').onclick = event => {
            const button = event.target.closest('[data-pinout]');
            if (button) showDetail(button.dataset.pinout);
        };
        document.getElementById('pin-stock').onclick = event => {
            const button = event.target.closest('[data-part]');
            if (button) openPartView(button.dataset.part);
        };
    });

    return { render, sectionFor, showList, showingDetail };
})();
