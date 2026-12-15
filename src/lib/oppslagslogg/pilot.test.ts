import { afterEach, describe, expect, it, vi } from 'vitest';
import { opprettOppslagsregistrering, opprettPilottransport, oppslagsloggPilotUrl } from './pilot';

const { warning } = vi.hoisted(() => ({ warning: vi.fn() }));
vi.mock('src/components/toasts', () => ({ toast: { warning } }));

afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

describe('oppslagsloggpilot', () => {
    it('registrerer bare én handling når liste og automatisk valgt dialog vises sammen', async () => {
        const send = vi.fn();
        const registrer = opprettOppslagsregistrering(send);

        registrer('MELDINGER', ['tråd-1', 'tråd-2']);
        registrer('DIALOG', ['tråd-1']);
        await Promise.resolve();

        expect(send.mock.calls).toEqual([['DIALOG']]);

        registrer('DIALOG', ['tråd-2']);
        await Promise.resolve();
        expect(send.mock.calls).toEqual([['DIALOG'], ['DIALOG']]);
    });

    it('hopper over tomme resultater og gjenvisning, men registrerer nye rader', async () => {
        const send = vi.fn();
        const registrer = opprettOppslagsregistrering(send);

        registrer('DOKUMENTER', []);
        registrer('DOKUMENTER', ['dokument-1', 'dokument-2']);
        await Promise.resolve();
        registrer('DOKUMENTER', ['dokument-2', 'dokument-1']);
        await Promise.resolve();
        expect(send).toHaveBeenCalledTimes(1);

        registrer('DOKUMENTER', ['dokument-2', 'dokument-3']);
        await Promise.resolve();
        expect(send.mock.calls).toEqual([['DOKUMENTER'], ['DOKUMENTER']]);
    });

    it('lar den første standardoversikten inngå i personoppslaget selv når den rendres senere', async () => {
        const send = vi.fn();
        const registrer = opprettOppslagsregistrering(send, true);

        registrer('PERSONOPPSLAG', ['person']);
        await Promise.resolve();
        registrer('HJEM', ['hjem']);
        await Promise.resolve();
        registrer('OVERSIKT', ['oversikt']);
        await Promise.resolve();

        expect(send.mock.calls).toEqual([['PERSONOPPSLAG'], ['OVERSIKT']]);
    });

    it('sender bare handlingskoden, ikke lokale identifikatorer', async () => {
        const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
        vi.stubGlobal('fetch', fetch);
        const registrer = opprettOppslagsregistrering(opprettPilottransport());

        registrer('DOKUMENT', ['privat-dokumentreferanse']);
        await Promise.resolve();

        expect(fetch).toHaveBeenCalledExactlyOnceWith(
            oppslagsloggPilotUrl,
            expect.objectContaining({ body: '{"handling":"DOKUMENT"}', referrerPolicy: 'no-referrer' })
        );
    });

    it('varsler én gang når mottaket er av, og sender ikke flere kandidater', async () => {
        const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 404 }));
        vi.stubGlobal('fetch', fetch);
        const send = opprettPilottransport();

        await send('PERSONOPPSLAG');
        await send('VARSLER');

        expect(fetch).toHaveBeenCalledTimes(1);
        expect(warning).toHaveBeenCalledTimes(1);
    });
});
