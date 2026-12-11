import { expect, type Page, type Route, test } from '@playwright/test';

async function openUtbetalinger(page: Page) {
    const entryRequested = Promise.withResolvers<void>();
    let entryRoute: Route | undefined;
    const pauseEntry: Parameters<Page['route']>[1] = (route) => {
        entryRoute = route;
        entryRequested.resolve();
    };
    const entryPattern = /\/src\/main\.tsx(?:\?.*)?$/;
    await page.route(entryPattern, pauseEntry);
    try {
        await page.goto('/new/person/utbetaling', { waitUntil: 'commit' });
        await entryRequested.promise;
        await page.waitForFunction(() => typeof Reflect.get(window, '$RefreshReg$') === 'function');
        await page.evaluate(
            async ({ modulePath, polyfillsPath, scenarioPath }) => {
                await import(polyfillsPath);
                const { worker, http, HttpResponse }: typeof import('../src/mock/browser') = await import(modulePath);
                const { getAapMockScenario }: typeof import('../src/mock/utbetalinger/aapUtbetalingerMock') =
                    await import(scenarioPath);
                const utbetalinger = getAapMockScenario('2026-09-28').utbetalinger.slice(0, 3);
                utbetalinger[0] = {
                    ...utbetalinger[0],
                    melding: 'Lang testutbetaling',
                    nettobelop: 6000,
                    ytelser: [
                        {
                            ...utbetalinger[0].ytelser[0],
                            ytelseskomponentListe: Array.from({ length: 80 }, (_, index) => ({
                                ytelseskomponenttype:
                                    index === 0
                                        ? 'Første detaljrad'
                                        : index === 79
                                          ? 'Siste detaljrad'
                                          : 'Lang testkomponent',
                                satsantall: 1,
                                satsbelop: 100,
                                satstype: 'Dagsats',
                                ytelseskomponentbelop: 100
                            })),
                            ytelseskomponentersum: 8000,
                            skattListe: [{ skattebelop: -2000 }],
                            skattsum: -2000,
                            nettobelop: 6000
                        }
                    ]
                };
                utbetalinger[2] = { ...utbetalinger[2], status: 'Ligger hos banken' };
                worker.use(
                    http.post('*/rest/utbetaling', ({ request }) => {
                        const url = new URL(request.url);
                        return HttpResponse.json({
                            utbetalinger,
                            periode: {
                                startDato: url.searchParams.get('startDato'),
                                sluttDato: url.searchParams.get('sluttDato')
                            }
                        });
                    })
                );
            },
            {
                modulePath: '/src/mock/browser.ts',
                polyfillsPath: '/src/extra-polyfills.ts',
                scenarioPath: '/src/mock/utbetalinger/aapUtbetalingerMock.ts'
            }
        );
    } finally {
        if (entryRoute) await entryRoute.continue();
        await page.unroute(entryPattern, pauseEntry);
    }
}

test('samlet utskrift har alle detaljer, sideskift og fungerende retur til skjermen', async ({ page }, testInfo) => {
    await page.clock.setFixedTime(new Date('2026-09-28T12:00:00'));
    await page.addInitScript(() => {
        localStorage.setItem('ny-modia-v2', '-1');
        localStorage.setItem(
            'modia-innstillinger-mock',
            JSON.stringify({
                sistLagret: '2020-04-07T12:12:54',
                innstillinger: { 'har-sett-oppstart-ny-modia': 'true' }
            })
        );
        window.print = () => {
            document.body.dataset.printCalls = String(Number(document.body.dataset.printCalls ?? 0) + 1);
            const header = document.querySelector('[class*="printHeader"]');
            const dokument = header?.parentElement;
            if (!dokument) throw new Error('Fant ikke utskriftsdokumentet');
            const kopi = dokument.cloneNode(true);
            if (!(kopi instanceof HTMLElement)) throw new Error('Ugyldig utskriftsdokument');
            kopi.id = 'utbetaling-print-preview';
            document.body.append(kopi);
        };
    });
    await openUtbetalinger(page);
    await expect(page.locator('.aksel-skeleton')).toHaveCount(0);

    const skrivUt = page.getByRole('button', { name: 'Skriv ut med alle detaljer', exact: true });
    await expect(skrivUt).toBeVisible();
    await skrivUt.focus();
    await skrivUt.press('Enter');
    const dokument = page.locator('#utbetaling-print-preview');
    await expect(dokument).toHaveCount(1);
    await expect(page.locator('body')).toHaveAttribute('data-print-calls', '1');
    await expect(page.locator('#root')).not.toHaveClass(/print-hide/);
    await expect(page.locator('body > div').filter({ has: page.locator('[class*="printHeader"]') })).toHaveCount(1);
    await expect(dokument.getByRole('region')).toHaveCount(0);

    await page.emulateMedia({ media: 'print' });
    await page.locator('#root').evaluate((root) => root.classList.add('print-hide'));
    const seksjoner = dokument.getByRole('region');
    await expect(seksjoner).toHaveCount(3);
    await expect(dokument.getByRole('rowheader', { name: 'Siste detaljrad', exact: true })).toHaveCount(1);
    await expect(seksjoner.last().getByRole('cell', { name: 'Siste detaljrad', exact: true })).toBeVisible();
    await expect(seksjoner.last().getByRole('row')).toHaveCount(83);
    await expect(seksjoner.first()).toContainText('Status: Ligger hos banken');
    for (const seksjon of await seksjoner.all()) {
        await expect(seksjon).toHaveCSS('break-before', 'page');
        await expect(seksjon.locator('.utbetaling-detaljer')).toHaveCSS('display', 'block');
        await expect(seksjon.locator('.utbetaling-ytelsedetaljer')).toHaveCSS('display', 'block');
        const klippet = await seksjon.evaluate((element) =>
            [...element.querySelectorAll('table')].some((tabell) => tabell.scrollWidth > tabell.clientWidth)
        );
        expect(klippet).toBe(false);
    }
    const pdf = await page.pdf({
        path: testInfo.outputPath('samlet-utskrift.pdf'),
        format: 'A4',
        printBackground: true
    });
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length).toBeGreaterThanOrEqual(5);
    await testInfo.attach('samlet-utskrift.pdf', { body: pdf, contentType: 'application/pdf' });

    await dokument.evaluate((element) => element.remove());
    await page.locator('#root').evaluate((root) => root.classList.remove('print-hide'));
    await page.emulateMedia({ media: 'screen' });
    await expect(skrivUt).toBeVisible();
    await page.getByRole('button', { name: 'Skriv ut', exact: true }).click();
    await expect(dokument).toHaveCount(1);
    await expect(page.locator('body')).toHaveAttribute('data-print-calls', '2');
    await expect(dokument.locator('.utbetalinger-detaljutskrift')).toHaveCount(0);
    await expect(page.locator('#root')).not.toHaveClass(/print-hide/);
});
