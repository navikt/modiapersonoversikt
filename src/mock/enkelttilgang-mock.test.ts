import { HttpResponse, http, type PathParams } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiBaseUri, postConfig } from '../api/config';
import {
    ENKELTTILGANG_MOCK_STORAGE_KEY,
    ENKELTTILGANG_TESTPERSON,
    getEnkelttilgangHandlers,
    TESTPERSON_UTEN_ENKELTTILGANG
} from './enkelttilgang-mock';
import { server } from './node';
import { hentPersondata } from './persondata/persondata';

function post(path: string, body: object) {
    return fetch(new URL(`${apiBaseUri}${path}`, window.location.origin), postConfig(body));
}

beforeEach(() => {
    sessionStorage.removeItem(ENKELTTILGANG_MOCK_STORAGE_KEY);
    server.use(...getEnkelttilgangHandlers());
});
afterEach(() => sessionStorage.removeItem(ENKELTTILGANG_MOCK_STORAGE_KEY));

describe('manuell mock av enkelttilgang', () => {
    it.each([false, true])(
        'avslår testpersonen uten søkerettighet også når den andre testpersonen har tilgang: %s',
        async (annenTestpersonHarTilgang) => {
            if (annenTestpersonHarTilgang) {
                sessionStorage.setItem(ENKELTTILGANG_MOCK_STORAGE_KEY, 'true');
            }
            const person = { fnr: TESTPERSON_UTEN_ENKELTTILGANG };
            expect(await (await post('/tilgang', person)).json()).toMatchObject({ harTilgang: false });
            expect(await (await post('/tilgang/enkelttilgang/status', person)).json()).toEqual({
                kanOpprette: false
            });
            const response = await post('/tilgang/enkelttilgang', {
                brukerId: person.fnr,
                begrunnelse: 'Syntetisk testbegrunnelse',
                varighet: { type: 'ut-dagen' }
            });
            expect(response.status).toBe(403);
            expect(await (await post('/tilgang', person)).json()).toMatchObject({ harTilgang: false });
            expect(hentPersondata(person.fnr)?.person.personIdent).toBe(person.fnr);
        }
    );

    it('lar eksisterende tilgangshåndtering lese forespørselen for andre personer', async () => {
        server.use(
            ...getEnkelttilgangHandlers(),
            http.post<PathParams, { fnr: string }>(`${apiBaseUri}/tilgang`, async ({ request }) =>
                HttpResponse.json({ fnr: (await request.json()).fnr, harTilgang: true })
            )
        );
        const annenPerson = { fnr: '00000000001' };
        expect(await (await post('/tilgang', annenPerson)).json()).toEqual({ ...annenPerson, harTilgang: true });
    });

    it('avslår først og gir tilgang til testpersonens data etter innsending', async () => {
        const person = { fnr: ENKELTTILGANG_TESTPERSON };
        expect(await (await post('/tilgang', person)).json()).toMatchObject({ harTilgang: false });
        expect(await (await post('/tilgang/enkelttilgang/status', person)).json()).toEqual({ kanOpprette: true });

        const response = await post('/tilgang/enkelttilgang', {
            brukerId: ENKELTTILGANG_TESTPERSON,
            begrunnelse: 'Syntetisk testbegrunnelse',
            varighet: { type: 'ut-dagen' }
        });
        expect(response.ok).toBe(true);
        expect(await response.json()).toEqual({ status: 'opprettet' });
        server.use(...getEnkelttilgangHandlers());
        expect(await (await post('/tilgang', person)).json()).toEqual({ harTilgang: true });
        expect(await (await post('/tilgang/enkelttilgang/status', person)).json()).toEqual({ kanOpprette: false });
        expect(hentPersondata(ENKELTTILGANG_TESTPERSON)?.person.personIdent).toBe(ENKELTTILGANG_TESTPERSON);
    });

    it('gir ikke andre personer enkelttilgang', async () => {
        const annenPerson = '00000000001';
        expect(await (await post('/tilgang/enkelttilgang/status', { fnr: annenPerson })).json()).toEqual({
            kanOpprette: false
        });
        const response = await post('/tilgang/enkelttilgang', {
            brukerId: annenPerson,
            begrunnelse: 'Syntetisk testbegrunnelse',
            varighet: { type: 'ut-dagen' }
        });
        expect(response.status).toBe(403);
        expect(await (await post('/tilgang', { fnr: ENKELTTILGANG_TESTPERSON })).json()).toMatchObject({
            harTilgang: false
        });
    });
});
