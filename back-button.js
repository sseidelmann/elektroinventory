// Android-"Zurück" schließt das oberste offene Fenster statt die App.
// Je offenem Fenster liegt ein Eintrag im Browser-Verlauf; "Zurück" verbraucht ihn.
(() => {
    // Von oben nach unten: [Element, Schließen]. null = muss beantwortet werden.
    const LAYERS = [
        ['conflict-modal', null],
        ['viewer', () => Attachments.close()],
        ['confirm-modal', () => closeConfirmModal()],
        ['delete-cab-modal', () => closeDeleteCabinetModal()],
        ['part-modal', () => closePartModal()],
        ['cabinet-modal', () => closeCabinetModal()],
        ['view-modal', () => closePartView()],
        ['bin-modal', () => closeBinModal()],
        ['pin-detail', () => Pinouts.showList()],
        ['project-detail', () => Projects.showList()],
        ['tool-page', () => ToolNav.home()],
        ['view-settings', () => switchTab('parts')]
    ];

    const openLayers = () => LAYERS.filter(([id]) => !document.getElementById(id).classList.contains('hidden'));

    let pushed = 0;         // eigene Einträge im Verlauf
    let returningTo = null; // läuft gerade ein history.go(), dann erst dessen popstate abwarten

    function sync() {
        if (returningTo !== null) return;
        const open = openLayers().length;
        while (pushed < open) history.pushState({ layer: ++pushed }, '');
        if (pushed > open) {
            // Fenster wurde in der App geschlossen: überzählige Einträge zurücknehmen.
            returningTo = open;
            history.go(open - pushed);
        }
    }

    window.addEventListener('popstate', () => {
        if (returningTo !== null) {
            pushed = returningTo;
            returningTo = null;
        } else if (pushed > 0) {
            pushed--;
            openLayers()[0]?.[1]?.();
        }
        sync();
    });

    const observer = new MutationObserver(sync);
    LAYERS.forEach(([id]) => observer.observe(document.getElementById(id), { attributes: true, attributeFilter: ['class'] }));
})();
