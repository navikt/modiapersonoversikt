import type { Innsendingsforesporsel } from '@navikt/midlertidig-tilgang-skjema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hentEnkelttilgangStatus, sendEnkelttilgang } from './api';

const request: Innsendingsforesporsel = {
    brukerId: '00000000001',
    begrunnelse: 'Syntetisk testbegrunnelse',
    varighet: { type: 'tre-dager' }
};

afterEach(() => vi.unstubAllGlobals());

describe('innsending av enkelttilgang', () => {
    it('sender kontrakten og avbruddssignalet uten retry', async () => {
        const fetchMock = vi.fn().mockResolvedValue(Response.json({ status: 'opprettet' }));
        vi.stubGlobal('fetch', fetchMock);
        const signal = new AbortController().signal;
        await expect(sendEnkelttilgang(request, { signal })).resolves.toEqual({ status: 'opprettet' });
        expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
            '/proxy/azure-api/rest/tilgang/enkelttilgang',
            expect.objectContaining({
                method: 'POST',
                credentials: 'include',
                body: JSON.stringify(request),
                signal,
                redirect: 'error',
                headers: expect.objectContaining({ 'X-Modia-Enkelttilgang': '1' })
            })
        );
    });

    it.each([{ status: 'valideringsfeil', felter: ['begrunnelse'] }, { status: 'teknisk-feil' }, { status: 'ukjent' }])(
        'bevarer bekreftet resultat $status',
        async (body) => {
            vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body)));
            await expect(sendEnkelttilgang(request, { signal: new AbortController().signal })).resolves.toEqual(body);
        }
    );

    it.each([
        { status: 'valideringsfeil', felter: [] },
        { status: 'valideringsfeil', felter: ['ukjent'] },
        { status: 'valideringsfeil', felter: ['dato', 'ukjent'] },
        { status: 'OK' },
        null
    ])('behandler ugyldig svar som ukjent, ikke som teknisk feil', async (body) => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body)));
        await expect(sendEnkelttilgang(request, { signal: new AbortController().signal })).resolves.toEqual({
            status: 'ukjent'
        });
    });

    it.each([400, 401, 403, 500, 504])('stoler ikke på suksess-body ved HTTP %i', async (status) => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ status: 'opprettet' }, { status })));
        await expect(sendEnkelttilgang(request, { signal: new AbortController().signal })).resolves.toEqual({
            status: 'ukjent'
        });
    });

    it('lar komponenten behandle nettverksbrudd som ukjent uten retry', async () => {
        const fetchMock = vi.fn().mockRejectedValue(new TypeError('Nettverksbrudd'));
        vi.stubGlobal('fetch', fetchMock);
        await expect(sendEnkelttilgang(request, { signal: new AbortController().signal })).rejects.toThrow();
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('avviser ugyldig rettighetssvar i stedet for å skjule en teknisk feil', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ kanOpprette: 'true' })));
        await expect(hentEnkelttilgangStatus(request.brukerId, new AbortController().signal)).rejects.toThrow();
    });
});
