import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page, type Route, test } from '@playwright/test';
import proxyConfig from '../proxy-config-dev.json' with { type: 'json' };

async function openScenario(
    page: Page,
    scenario: {
        pilot?: boolean;
        resultat?: 'opprettet' | 'ukjent' | 'teknisk-feil';
        tilgangEtterOpprettelse?: boolean;
    } = {},
    navigate: () => Promise<unknown> = () => page.goto('/new/person/hjem', { waitUntil: 'commit' })
) {
    await page.addInitScript(() => {
        window.localStorage.setItem('ny-modia-v2', '-1');
        window.localStorage.setItem(
            'modia-innstillinger-mock',
            JSON.stringify({
                sistLagret: '2020-04-07T12:12:54',
                innstillinger: { 'har-sett-oppstart-ny-modia': 'true' }
            })
        );
    });
    const entryRequested = Promise.withResolvers<void>();
    let entryRoute: Route | undefined;
    await page.route('**/src/main.tsx', (route) => {
        entryRoute = route;
        entryRequested.resolve();
    });
    const statusResponse = page.waitForResponse((response) =>
        response.url().endsWith('/rest/tilgang/enkelttilgang/status')
    );
    await navigate();
    await entryRequested.promise;
    await page.waitForFunction(() => typeof Reflect.get(window, '$RefreshReg$') === 'function');
    await page.evaluate(async (scenario) => {
        const polyfills = '/src/extra-polyfills.ts';
        const modulePath = '/src/mock/browser.ts';
        await import(polyfills);
        const { worker, http, HttpResponse }: typeof import('../src/mock/browser') = await import(modulePath);
        let opprettet = false;
        const requests: unknown[] = [];
        Reflect.set(window, 'enkelttilgangTestRequests', requests);
        Reflect.set(window, 'enkelttilgangTestAccessChecks', 0);
        worker.use(
            http.post('*/rest/tilgang', () => {
                Reflect.set(
                    window,
                    'enkelttilgangTestAccessChecks',
                    Reflect.get(window, 'enkelttilgangTestAccessChecks') + 1
                );
                return HttpResponse.json({
                    harTilgang: opprettet && scenario.tilgangEtterOpprettelse === true,
                    message: 'Syntetisk overstyrbart avslag'
                });
            }),
            http.post('*/rest/tilgang/enkelttilgang/status', () =>
                HttpResponse.json({ kanOpprette: scenario.pilot !== false })
            ),
            http.post('*/rest/tilgang/enkelttilgang', async ({ request }) => {
                requests.push(await request.json());
                opprettet = scenario.resultat === 'opprettet';
                return HttpResponse.json({ status: scenario.resultat ?? 'ukjent' });
            })
        );
    }, scenario);
    if (!entryRoute) throw new Error('Applikasjonens startpunkt ble ikke fanget opp');
    await entryRoute.continue();
    await page.unroute('**/src/main.tsx');
    await expect(page.getByText('Syntetisk overstyrbart avslag').first()).toBeVisible();
    expect((await statusResponse).ok()).toBe(true);
}

async function openForm(page: Page) {
    const button = page.getByRole('button', { name: 'Be om tilgang', exact: true });
    await expect(button).toBeEnabled();
    await button.focus();
    await button.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Enkelttilgang', exact: true });
    await expect(dialog).toBeVisible();
    return dialog;
}

test('suksessknappen laster siden på nytt og henter en ny tilgangsbeslutning før personvisning', async ({ page }) => {
    await page.addInitScript(() => {
        window.localStorage.setItem('context-bruker', '01810050019');
        window.localStorage.setItem('ny-modia-v2', '-1');
        window.localStorage.setItem(
            'modia-innstillinger-mock',
            JSON.stringify({
                sistLagret: '2020-04-07T12:12:54',
                innstillinger: { 'har-sett-oppstart-ny-modia': 'true' }
            })
        );
    });
    await page.goto('/new/person/hjem');
    const avslag = page
        .getByText('Du har ikke tilgang til brukerens geografiske område eller oppfølgingsenhet.')
        .first();
    await expect(avslag).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ikke tilgang til bruker' })).toBeVisible();
    await expect(page.getByText('Du kan be om midlertidig tilgang til brukeren.')).toBeVisible();
    await expect(page.getByTestId('person-route')).toHaveCount(0);
    const dialog = await openForm(page);
    await dialog.getByRole('radio', { name: 'Ut dagen' }).check();
    await dialog.getByRole('textbox', { name: /Hvorfor trenger du tilgang/ }).fill('Syntetisk testbegrunnelse');
    await dialog.getByRole('button', { name: 'Be om tilgang', exact: true }).click();
    await expect(dialog.getByText(/Midlertidig tilgang er opprettet/)).toBeVisible();
    await expect(dialog).toBeVisible();
    await expect(avslag).toBeVisible();
    await expect(page.getByTestId('person-route')).toHaveCount(0);
    const reload = dialog.getByRole('button', { name: 'Lukk og last siden på nytt', exact: true });
    await expect(reload).toBeEnabled();
    const [tilgang] = await Promise.all([
        page.waitForResponse((response) => new URL(response.url()).pathname.endsWith('/rest/tilgang')),
        reload.click()
    ]);
    expect(await tilgang.json()).toMatchObject({ harTilgang: true });
    await expect(page.getByTestId('person-route')).toBeVisible();
    await expect(avslag).toHaveCount(0);
});

test('skjuler inngangen uten pilotrettighet', async ({ page }) => {
    const skjemaRequests: string[] = [];
    page.on('request', (request) => {
        if (request.url().includes('/midlertidig-tilgang-skjema/')) skjemaRequests.push(request.url());
    });
    await openScenario(page, { pilot: false });
    await expect(page.getByRole('button', { name: 'Be om tilgang', exact: true })).toHaveCount(0);
    await expect(page.getByTestId('person-route')).toHaveCount(0);
    expect(skjemaRequests).toEqual([]);
});

test('viser lastefeil uten å opprette skjema når CDN-modulen ikke kan hentes', async ({ page }) => {
    let nedlastinger = 0;
    await page.route('https://cdn.nav.no/personoversikt/midlertidig-tilgang-skjema/**/*.wc.js', (route) => {
        nedlastinger++;
        return route.abort('failed');
    });
    await page.route('**/proxy/azure-api/rest/tilgang/enkelttilgang/status', (route) =>
        route.fulfill({ json: { kanOpprette: true } })
    );
    await page.goto('/e2e/fixtures/enkelttilgang.html');
    await expect(
        page.getByText('Kunne ikke laste skjemaet for midlertidig tilgang. Last siden på nytt.')
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Be om tilgang', exact: true })).toHaveCount(0);
    await expect(page.locator('midlertidig-tilgang-skjema')).toHaveCount(0);
    expect(nedlastinger).toBe(1);
});

test('manuell mockperson uten søkerettighet viser avslag uten skjema', async ({ page }) => {
    await page.addInitScript(() => {
        window.localStorage.setItem('context-bruker', '02810050058');
        window.localStorage.setItem('ny-modia-v2', '-1');
        window.localStorage.setItem(
            'modia-innstillinger-mock',
            JSON.stringify({
                sistLagret: '2020-04-07T12:12:54',
                innstillinger: { 'har-sett-oppstart-ny-modia': 'true' }
            })
        );
        window.sessionStorage.setItem('modia-enkelttilgang-mock-opprettet', 'true');
    });
    const statusResponse = page.waitForResponse((response) =>
        response.url().endsWith('/rest/tilgang/enkelttilgang/status')
    );
    await page.goto('/new/person/hjem');
    expect(await (await statusResponse).json()).toEqual({ kanOpprette: false });
    await expect(
        page.getByText('Du har ikke tilgang til brukerens geografiske område eller oppfølgingsenhet.')
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ikke tilgang til bruker' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Be om tilgang', exact: true })).toHaveCount(0);
    await expect(page.getByText('Du kan be om midlertidig tilgang til brukeren.')).toHaveCount(0);
    await expect(page.getByTestId('person-route')).toHaveCount(0);
});

test('bygger inn skjemaet med tastatur og datovelger uten automatisk tilgangssjekk etter innsending', async ({
    page
}) => {
    await openScenario(page, { resultat: 'opprettet', tilgangEtterOpprettelse: true });
    const accessChecks = await page.evaluate(() => Reflect.get(window, 'enkelttilgangTestAccessChecks'));
    const dialog = await openForm(page);
    await expect(dialog.locator(':focus')).toHaveCount(1);
    await dialog.getByRole('radio', { name: 'Egendefinert' }).check();
    await dialog.getByRole('button', { name: 'Åpne datovelger' }).click();
    const kalender = dialog.getByRole('dialog', { name: 'Velg dato' });
    await expect(kalender).toBeVisible();
    await kalender.press('Escape');
    await expect(dialog.getByRole('button', { name: 'Åpne datovelger' })).toBeFocused();
    await dialog.getByRole('textbox', { name: /Hvorfor trenger du tilgang/ }).fill('Syntetisk testbegrunnelse');
    const axe = await new AxeBuilder({ page }).include('midlertidig-tilgang-skjema').analyze();
    expect(axe.violations).toEqual([]);
    await dialog.getByRole('radio', { name: '3 dager' }).check();
    await dialog.getByRole('button', { name: 'Be om tilgang', exact: true }).click();
    await expect(dialog.getByText(/Midlertidig tilgang er opprettet/)).toBeVisible();
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId('person-route')).toHaveCount(0);
    expect(await page.evaluate(() => Reflect.get(window, 'enkelttilgangTestAccessChecks'))).toBe(accessChecks);
    const requests = await page.evaluate(() => Reflect.get(window, 'enkelttilgangTestRequests'));
    expect(requests).toEqual([
        { brukerId: expect.any(String), begrunnelse: 'Syntetisk testbegrunnelse', varighet: { type: 'tre-dager' } }
    ]);
});

test('bekreftet opprettelse viser ikke beskyttet innhold når ny sideinnlasting avslår', async ({ page }) => {
    await openScenario(page, { resultat: 'opprettet' });
    const dialog = await openForm(page);
    await dialog.getByRole('radio', { name: 'Ut dagen' }).check();
    await dialog.getByRole('textbox', { name: /Hvorfor trenger du tilgang/ }).fill('Syntetisk testbegrunnelse');
    await dialog.getByRole('button', { name: 'Be om tilgang', exact: true }).click();
    await expect(dialog.getByText(/Midlertidig tilgang er opprettet/)).toBeVisible();
    await expect(page.getByTestId('person-route')).toHaveCount(0);
    await openScenario(page, { pilot: false }, () =>
        dialog.getByRole('button', { name: 'Lukk og last siden på nytt', exact: true }).click({ noWaitAfter: true })
    );
    await expect(page.getByText('Syntetisk overstyrbart avslag').first()).toBeVisible();
    await expect(page.getByTestId('person-route')).toHaveCount(0);
});

test('ukjent resultat sperrer ny innsending og lukking tømmer felter og gjenoppretter fokus', async ({ page }) => {
    await openScenario(page, { resultat: 'ukjent' });
    const dialog = await openForm(page);
    await dialog.getByRole('radio', { name: 'Ut dagen' }).check();
    await dialog.getByRole('textbox', { name: /Hvorfor trenger du tilgang/ }).fill('Syntetisk testbegrunnelse');
    await dialog.getByRole('button', { name: 'Be om tilgang', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText('Vi vet ikke om du har fått tilgang');
    await expect(dialog.getByRole('button', { name: 'Be om tilgang', exact: true })).toBeDisabled();
    expect(await page.evaluate(() => Reflect.get(window, 'enkelttilgangTestRequests').length)).toBe(1);
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(page.getByRole('button', { name: 'Be om tilgang', exact: true })).toBeFocused();
    const reopened = await openForm(page);
    await expect(reopened.getByRole('textbox', { name: /Hvorfor trenger du tilgang/ })).toHaveValue('');
    await expect(page.getByTestId('person-route')).toHaveCount(0);
});

test('vanlig lukking av suksessdialogen laster ikke siden på nytt', async ({ page }) => {
    await openScenario(page, { resultat: 'opprettet' });
    const dialog = await openForm(page);
    await dialog.getByRole('radio', { name: 'Ut dagen' }).check();
    await dialog.getByRole('textbox', { name: /Hvorfor trenger du tilgang/ }).fill('Syntetisk testbegrunnelse');
    await dialog.getByRole('button', { name: 'Be om tilgang', exact: true }).click();
    await expect(dialog.getByText(/Midlertidig tilgang er opprettet/)).toBeVisible();
    const navigations: string[] = [];
    page.on('framenavigated', (frame) => {
        if (frame === page.mainFrame()) navigations.push(frame.url());
    });
    await dialog.getByRole('button', { name: 'Lukk', exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect
        .poll(() => page.evaluate(() => document.querySelector('midlertidig-tilgang-skjema')?.open))
        .toBe(false);
    await expect(page.getByRole('button', { name: 'Be om tilgang', exact: true })).toBeFocused();
    await openForm(page);
    expect(navigations).toEqual([]);
    await expect(page.getByTestId('person-route')).toHaveCount(0);
});

test('konsumentens innbygging fungerer med uendret CSP uten mockbibliotekets eval', async ({ page }) => {
    const csp = Object.entries(proxyConfig.contentSecurityPolicy)
        .map(([key, values]) => `${key === 'scriptSrc' ? 'script-src' : key} ${values.join(' ')}`)
        .join('; ');
    const violations: string[] = [];
    await page.exposeFunction('registrerCspBrudd', (directive: string) => violations.push(directive));
    await page.addInitScript(() => {
        window.addEventListener('securitypolicyviolation', (event) => {
            Reflect.get(window, 'registrerCspBrudd')(event.effectiveDirective);
        });
    });
    await page.route('**/e2e/fixtures/enkelttilgang.html', async (route) => {
        const response = await route.fetch();
        await route.fulfill({ response, headers: { ...response.headers(), 'Content-Security-Policy': csp } });
    });
    await page.route('**/proxy/azure-api/rest/tilgang/enkelttilgang/status', (route) =>
        route.fulfill({ json: { kanOpprette: true } })
    );
    const requests: unknown[] = [];
    await page.route('**/proxy/azure-api/rest/tilgang/enkelttilgang', (route) => {
        requests.push(route.request().postDataJSON());
        return route.fulfill({ json: { status: 'opprettet' } });
    });
    await page.goto('/e2e/fixtures/enkelttilgang.html');
    const dialog = await openForm(page);
    await expect(dialog.locator(':focus')).toHaveCount(1);
    expect(await dialog.evaluate((element) => getComputedStyle(element).position)).toBe('fixed');
    await dialog.getByRole('radio', { name: 'Egendefinert' }).check();
    await dialog.getByRole('button', { name: 'Åpne datovelger' }).click();
    const kalender = dialog.getByRole('dialog', { name: 'Velg dato' });
    await expect(kalender).toBeVisible();
    await kalender.press('Escape');
    await expect(dialog.getByRole('button', { name: 'Åpne datovelger' })).toBeFocused();
    await dialog.getByRole('radio', { name: 'Ut dagen' }).check();
    await dialog.getByRole('textbox', { name: /Hvorfor trenger du tilgang/ }).fill('Syntetisk testbegrunnelse');
    await dialog.getByRole('button', { name: 'Be om tilgang', exact: true }).click();
    await expect(dialog.getByText(/Midlertidig tilgang er opprettet/)).toBeVisible();
    expect(requests).toEqual([
        { brukerId: '00000000001', begrunnelse: 'Syntetisk testbegrunnelse', varighet: { type: 'ut-dagen' } }
    ]);
    expect(violations).toEqual([]);
});
