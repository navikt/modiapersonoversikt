import type { Innsendingsforesporsel } from '@navikt/midlertidig-tilgang-skjema';
import { HttpResponse, http, type PathParams } from 'msw';
import { apiBaseUri } from '../api/config';

// Syntetisk ident med testmåned (+80) og gyldige kontrollsifre.
export const ENKELTTILGANG_TESTPERSON = '01810050019';
export const TESTPERSON_UTEN_ENKELTTILGANG = '02810050058';
export const ENKELTTILGANG_MOCK_STORAGE_KEY = 'modia-enkelttilgang-mock-opprettet';

export function getEnkelttilgangHandlers() {
    const harTilgang = () => sessionStorage.getItem(ENKELTTILGANG_MOCK_STORAGE_KEY) === 'true';

    return [
        http.post<PathParams, { fnr: string }>(`${apiBaseUri}/tilgang`, async ({ request }) => {
            const { fnr } = await request.clone().json();
            if (fnr !== ENKELTTILGANG_TESTPERSON && fnr !== TESTPERSON_UTEN_ENKELTTILGANG) return;
            return HttpResponse.json(
                fnr === ENKELTTILGANG_TESTPERSON && harTilgang()
                    ? { harTilgang: true }
                    : {
                          harTilgang: false,
                          message: 'Du har ikke tilgang til brukerens geografiske område eller oppfølgingsenhet.'
                      }
            );
        }),
        http.post<PathParams, { fnr: string }>(`${apiBaseUri}/tilgang/enkelttilgang/status`, async ({ request }) => {
            const { fnr } = await request.json();
            return HttpResponse.json({ kanOpprette: fnr === ENKELTTILGANG_TESTPERSON && !harTilgang() });
        }),
        http.post<PathParams, Innsendingsforesporsel>(`${apiBaseUri}/tilgang/enkelttilgang`, async ({ request }) => {
            const { brukerId } = await request.json();
            if (brukerId !== ENKELTTILGANG_TESTPERSON) {
                return HttpResponse.json({ status: 'teknisk-feil' }, { status: 403 });
            }
            sessionStorage.setItem(ENKELTTILGANG_MOCK_STORAGE_KEY, 'true');
            return HttpResponse.json({ status: 'opprettet' });
        })
    ];
}
