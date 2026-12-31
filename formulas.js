// Formelsammlung im Reiter "Tools": durchsuchbare Karten mit Formel, Erklärung und Beispiel.
const Formulas = (() => {
    // { group, title, keys (zusätzliche Suchwörter), formulas, legend, example, note, tool, table }
    const LIST = [
        { group: 'Grundlagen', title: 'Ohmsches Gesetz', keys: 'spannung strom widerstand uri', tool: 'ohm',
          formulas: ['U = R · I', 'I = U / R', 'R = U / I'], legend: 'U Spannung (V), I Strom (A), R Widerstand (Ω)',
          example: '5 V an 220 Ω ergeben 22,7 mA.' },
        { group: 'Grundlagen', title: 'Elektrische Leistung', keys: 'watt verlust', tool: 'ohm',
          formulas: ['P = U · I', 'P = I² · R', 'P = U² / R'], legend: 'P Leistung (W)',
          example: '12 V an 100 Ω ergeben 1,44 W.', note: 'Widerstände mit der doppelten Belastbarkeit wählen.' },
        { group: 'Grundlagen', title: 'Reihenschaltung', keys: 'serie widerstand kondensator',
          formulas: ['R = R1 + R2 + …', '1/C = 1/C1 + 1/C2 + …'], legend: 'Durch alle Bauteile fließt derselbe Strom.',
          example: '1 kΩ + 470 Ω = 1,47 kΩ.' },
        { group: 'Grundlagen', title: 'Parallelschaltung', keys: 'widerstand kondensator',
          formulas: ['1/R = 1/R1 + 1/R2 + …', 'R = R1 · R2 / (R1 + R2)', 'C = C1 + C2 + …'], legend: 'An allen Bauteilen liegt dieselbe Spannung. Die zweite Formel gilt für genau zwei Widerstände.',
          example: 'Zweimal 10 kΩ parallel ergibt 5 kΩ.' },
        { group: 'Grundlagen', title: 'Spannungsteiler', keys: 'teiler pegel', tool: 'divider',
          formulas: ['Ua = Ue · R2 / (R1 + R2)'], legend: 'R1 liegt oben (an Ue), R2 unten (an GND).',
          example: '5 V mit R1 = 1 kΩ und R2 = 2 kΩ ergeben 3,33 V.', note: 'Nur für Signale, nicht zur Versorgung von Verbrauchern.' },

        { group: 'Kondensatoren & Filter', title: 'Ladezeit (RC-Glied)', keys: 'zeitkonstante tau entladen',
          formulas: ['τ = R · C'], legend: 'Nach 1 τ sind 63 % erreicht, nach 5 τ über 99 %.',
          example: '10 kΩ und 100 µF ergeben τ = 1 s.' },
        { group: 'Kondensatoren & Filter', title: 'Grenzfrequenz', keys: 'tiefpass hochpass filter',
          formulas: ['f = 1 / (2 · π · R · C)'], legend: 'Gilt für RC-Tiefpass und RC-Hochpass.',
          example: '1 kΩ und 100 nF ergeben 1,59 kHz.' },
        { group: 'Kondensatoren & Filter', title: 'Gespeicherte Energie', keys: 'kondensator joule',
          formulas: ['E = ½ · C · U²'], legend: 'E Energie (J), C Kapazität (F)',
          example: '1000 µF bei 12 V speichern 72 mJ.' },
        { group: 'Kondensatoren & Filter', title: 'Glättung nach dem Gleichrichter', keys: 'netzteil ripple brumm siebelko',
          formulas: ['ΔU ≈ I / (f · C)'], legend: 'ΔU Restwelligkeit, f = 100 Hz beim Brückengleichrichter an 50 Hz.',
          example: '0,5 A an 2200 µF ergeben etwa 2,3 V.' },

        { group: 'Halbleiter & Regler', title: 'LED-Vorwiderstand', keys: 'leuchtdiode', tool: 'led',
          formulas: ['R = (Uv − Uf) / I'], legend: 'Uv Versorgung, Uf Flussspannung der LED',
          example: '5 V, rote LED (2 V), 10 mA: 300 Ω, also 330 Ω.' },
        { group: 'Halbleiter & Regler', title: 'Transistor als Schalter', keys: 'basiswiderstand npn bc547 relais',
          formulas: ['IB ≈ IC / 10', 'RB = (Us − 0,7 V) / IB'], legend: 'IC Laststrom, IB Basisstrom, Us Steuerspannung. Den Widerstand eher kleiner wählen.',
          example: '5 V Steuerung, 100 mA Last: 430 Ω, also 390 Ω.', note: 'Relais und Motoren brauchen eine Freilaufdiode. Den zulässigen Strom des Steuerpins prüfen.' },
        { group: 'Halbleiter & Regler', title: 'Verlustleistung am Linearregler', keys: '7805 lm1117 spannungsregler wärme',
          formulas: ['P = (Ue − Ua) · I'], legend: 'Ue Eingang, Ua Ausgang',
          example: '12 V auf 5 V bei 0,5 A: 3,5 W, das braucht einen Kühlkörper.' },
        { group: 'Halbleiter & Regler', title: 'Temperatur und Kühlkörper', keys: 'rth wärmewiderstand to-220',
          formulas: ['Tj = Ta + P · Rth'], legend: 'Tj Chiptemperatur, Ta Umgebung, Rth Wärmewiderstand (K/W). TO-220 ohne Kühlkörper: etwa 50 bis 65 K/W.',
          example: '1 W bei 25 °C und 65 K/W: 90 °C.' },
        { group: 'Halbleiter & Regler', title: 'LM317 einstellen', keys: 'spannungsregler einstellbar',
          formulas: ['Ua ≈ 1,25 V · (1 + R2 / R1)'], legend: 'R1 zwischen OUT und ADJ (üblich 240 Ω), R2 zwischen ADJ und GND.',
          example: 'R1 = 240 Ω und R2 = 720 Ω ergeben 5 V.' },

        { group: 'Praxis', title: 'Akkulaufzeit', keys: 'batterie kapazität mah',
          formulas: ['t ≈ 0,8 · C / I'], legend: 'C Kapazität (mAh), I Verbrauch (mA), t in Stunden. 0,8 als Reserve für Verluste.',
          example: '2000 mAh bei 100 mA: etwa 16 h.' },
        { group: 'Praxis', title: 'Mittlerer Strom mit Schlafphasen', keys: 'deep sleep esp batterie',
          formulas: ['I = (Ia · ta + Is · ts) / (ta + ts)'], legend: 'a = aktiv, s = schlafend',
          example: '80 mA für 2 s, 0,02 mA für 598 s: rund 0,29 mA.' },
        { group: 'Praxis', title: 'Spannungsfall in der Leitung', keys: 'kabel querschnitt länge kupfer',
          formulas: ['ΔU = 2 · l · I / (56 · A)'], legend: 'l einfache Länge (m), I Strom (A), A Querschnitt (mm²), Kupfer',
          example: '5 m, 2 A, 0,75 mm²: 0,48 V.', note: 'Gedacht für Kleinspannung, nicht zur Auslegung von Netzleitungen.' },
        { group: 'Praxis', title: 'PWM-Mittelwert', keys: 'tastgrad duty cycle dimmen',
          formulas: ['U = Uv · Tastgrad'], legend: 'Tastgrad zwischen 0 und 1',
          example: '12 V bei 25 %: im Mittel 3 V.' },
        { group: 'Praxis', title: 'Frequenz und Periodendauer', keys: 'hertz zeit',
          formulas: ['f = 1 / T', 'T = 1 / f'], legend: 'f Frequenz (Hz), T Periodendauer (s)',
          example: '20 ms Periode sind 50 Hz.' },

        { group: 'Tabellen', title: 'Vorsätze', keys: 'pico nano mikro milli kilo mega giga einheiten',
          table: [['p (Piko)', '10⁻¹²'], ['n (Nano)', '10⁻⁹'], ['µ (Mikro)', '10⁻⁶'], ['m (Milli)', '10⁻³'], ['k (Kilo)', '10³'], ['M (Mega)', '10⁶'], ['G (Giga)', '10⁹']] },
        { group: 'Tabellen', title: 'E-Reihen', keys: 'e6 e12 e24 normwerte',
          table: [['E6', '10 15 22 33 47 68'], ['E12', '10 12 15 18 22 27 33 39 47 56 68 82'], ['E24', '10 11 12 13 15 16 18 20 22 24 27 30 33 36 39 43 47 51 56 62 68 75 82 91']] },
        { group: 'Tabellen', title: 'Kondensator-Codes', keys: '104 103 keramik aufdruck toleranz',
          table: [['101', '100 pF'], ['102', '1 nF'], ['103', '10 nF'], ['104', '100 nF'], ['224', '220 nF'], ['105', '1 µF'], ['J / K / M', '±5 % / ±10 % / ±20 %']],
          note: 'Zwei Ziffern Wert, die dritte ist die Zahl der Nullen, in pF.' },
        { group: 'Tabellen', title: 'SMD-Widerstands-Codes', keys: '472 eia-96 aufdruck', tool: 'resistor',
          table: [['472', '4,7 kΩ'], ['4702', '47 kΩ'], ['4R7', '4,7 Ω'], ['0', 'Brücke (0 Ω)'], ['01C (EIA-96)', '10 kΩ']],
          note: 'Die letzte Ziffer ist die Zahl der Nullen, R steht für das Komma.' },
        { group: 'Tabellen', title: 'Drahtstärken AWG', keys: 'querschnitt mm² litze kabel',
          table: [['AWG 30', '0,05 mm²'], ['AWG 28', '0,08 mm²'], ['AWG 26', '0,13 mm²'], ['AWG 24', '0,20 mm²'], ['AWG 22', '0,33 mm²'], ['AWG 20', '0,52 mm²'], ['AWG 18', '0,82 mm²'], ['AWG 16', '1,31 mm²'], ['AWG 14', '2,08 mm²']] }
    ];
    const TOOL_LABELS = { ohm: 'Ohm & Leistung', divider: 'Spannungsteiler', led: 'LED-Rechner', resistor: 'Farbring-Rechner' };

    const $ = id => document.getElementById(id);

    function card(entry) {
        return `<details class="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <summary class="flex items-center gap-2 px-3.5 py-3 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                <span class="flex-1 min-w-0">
                    <span class="block text-sm font-bold">${entry.title}</span>
                    ${entry.formulas ? `<span class="block text-xs font-mono text-brand-700 dark:text-brand-300 truncate">${entry.formulas[0]}</span>` : ''}
                </span>
                <i data-lucide="chevron-down" class="w-4 h-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180"></i>
            </summary>
            <div class="px-3.5 pb-3.5 space-y-2.5 text-sm">
                ${entry.formulas ? `<div class="rounded-xl bg-slate-100 dark:bg-slate-800 px-3.5 py-3 font-mono font-semibold space-y-1">${entry.formulas.map(f => `<div>${f}</div>`).join('')}</div>` : ''}
                ${entry.legend ? `<p class="text-xs text-slate-500 dark:text-slate-400">${entry.legend}</p>` : ''}
                ${entry.table ? `<dl class="rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800">${entry.table.map(([k, v]) => `
                    <div class="flex justify-between gap-4 px-3 py-2"><dt class="shrink-0 text-slate-500 dark:text-slate-400">${k}</dt><dd class="font-mono font-semibold text-right">${v}</dd></div>`).join('')}</dl>` : ''}
                ${entry.example ? `<p><span class="font-semibold">Beispiel:</span> ${entry.example}</p>` : ''}
                ${entry.note ? `<p class="text-xs text-amber-600 dark:text-amber-400">${entry.note}</p>` : ''}
                ${entry.tool ? `<button type="button" data-goto="${entry.tool}" class="w-full px-3.5 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold">Zum ${TOOL_LABELS[entry.tool]}</button>` : ''}
            </div>
        </details>`;
    }

    function render() {
        const words = $('formula-search').value.trim().toLowerCase().split(/\s+/);
        const hits = LIST.filter(e => {
            const text = [e.group, e.title, e.keys, ...(e.formulas || []), ...(e.table || []).flat()].join(' ').toLowerCase();
            return words.every(w => text.includes(w));
        });
        const groups = [...new Set(hits.map(e => e.group))];
        $('formula-list').innerHTML = groups.map(group => `
            <div class="space-y-2">
                <h3 class="text-xs font-semibold text-slate-500 dark:text-slate-400">${group}</h3>
                ${hits.filter(e => e.group === group).map(card).join('')}
            </div>`).join('') || '<p class="text-xs text-slate-500">Nichts gefunden.</p>';
        lucide.createIcons();
    }

    window.addEventListener('DOMContentLoaded', () => {
        // Nur beim Suchen neu zeichnen, damit aufgeklappte Karten offen bleiben.
        render();
        $('formula-search').oninput = render;
        $('formula-list').onclick = event => {
            const button = event.target.closest('[data-goto]');
            if (button) ToolNav.open(button.dataset.goto);
        };
    });

    return { render };
})();
