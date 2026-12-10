import { act, cleanup, render, screen } from '@testing-library/react';
import { useSyncExternalStore } from 'react';
import {
    type ResultatSaksDokumenter,
    ResultatSaksDokumenterFeilendeSystemer
} from 'src/generated/modiapersonoversikt-api';
import { useSakerDokumenter } from 'src/lib/clients/modiapersonoversikt-api';
import { getAremarkSaksOgDokumenterListe } from 'src/mock/saksoversikt/aremark-saks-og-dokumenter-mock';
import { dokumentSearchSchema } from 'src/routes/new/dokument';
import { vi } from 'vitest';
import type { z } from 'zod';
import DokumentVisning from '../DokumentVisning';
import DokumentEgetVindu from './index';

let search: z.infer<typeof dokumentSearchSchema>;
let response: { data?: ResultatSaksDokumenter; isPending: boolean; isError: boolean };
const listeners = new Set<() => void>();

vi.mock('@tanstack/react-router', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@tanstack/react-router')>()),
    getRouteApi: () => ({ useSearch: () => search })
}));
vi.mock('src/lib/clients/modiapersonoversikt-api', () => ({
    useSakerDokumenter: vi.fn(() =>
        useSyncExternalStore(
            (listener) => {
                listeners.add(listener);
                return () => listeners.delete(listener);
            },
            () => response
        )
    )
}));
vi.mock('../DokumentVisning', () => ({ default: vi.fn(() => <div>Dokumentvisning</div>) }));

const original = getAremarkSaksOgDokumenterListe().dokumenter[0];
const journalpost = {
    ...original,
    journalpostId: 'journalpost-1',
    hoveddokument: { ...original.hoveddokument, dokumentreferanse: 'hoved-1' },
    vedlegg: [{ ...original.hoveddokument, dokumentreferanse: 'vedlegg-1' }]
};

beforeEach(() => {
    vi.clearAllMocks();
    search = dokumentSearchSchema.parse({ dokument: 'hoved-1' });
    response = {
        data: { dokumenter: [journalpost], temaer: [], feilendeSystemer: [] },
        isPending: false,
        isError: false
    };
});

afterEach(cleanup);

it.each(['hoved-1', 'vedlegg-1'])('finner journalposten for %s når lenken mangler journalpost', (dokument) => {
    search = dokumentSearchSchema.parse({ dokument });
    render(<DokumentEgetVindu fnr="00000000000" />);

    expect(vi.mocked(DokumentVisning).mock.calls[0]?.[0]).toEqual({
        fnr: '00000000000',
        url: `journalpost=journalpost-1&dokument=${dokument}`
    });
});

it('åpner lenker med journalpost direkte uten å hente dokumentlisten', () => {
    search = dokumentSearchSchema.parse({ dokument: 'hoved-1', journalpost: 'journalpost-2' });
    render(<DokumentEgetVindu fnr="00000000000" />);

    expect(useSakerDokumenter).not.toHaveBeenCalled();
    expect(vi.mocked(DokumentVisning).mock.calls[0]?.[0]).toEqual({
        fnr: '00000000000',
        url: 'journalpost=journalpost-2&dokument=hoved-1'
    });
});

it('venter på dokumentlisten før dokumentet åpnes', () => {
    response = { isPending: true, isError: false };
    render(<DokumentEgetVindu fnr="00000000000" />);
    expect(DokumentVisning).not.toHaveBeenCalled();

    act(() => {
        response = {
            data: { dokumenter: [journalpost], temaer: [], feilendeSystemer: [] },
            isPending: false,
            isError: false
        };
        for (const listener of listeners) {
            listener();
        }
    });
    expect(screen.getByText('Dokumentvisning')).toBeInTheDocument();
});

it('viser en feilmelding når dokumentlisten ikke kan hentes', () => {
    response = { isPending: false, isError: true };
    render(<DokumentEgetVindu fnr="00000000000" />);

    expect(screen.getByText('Kunne ikke hente dokumentlisten. Prøv å laste siden på nytt.')).toBeVisible();
    expect(DokumentVisning).not.toHaveBeenCalled();
});

it('viser en feilmelding når dokumentreferansen ikke finnes', () => {
    search = dokumentSearchSchema.parse({ dokument: 'ukjent' });
    render(<DokumentEgetVindu fnr="00000000000" />);

    expect(screen.getByText('Fant ikke dokumentet for denne personen. Kontroller lenken.')).toBeVisible();
    expect(DokumentVisning).not.toHaveBeenCalled();
});

it.each([ResultatSaksDokumenterFeilendeSystemer.SAF, ResultatSaksDokumenterFeilendeSystemer.JOARK])(
    'viser at dokumentlisten er ufullstendig ved feil fra %s',
    (system) => {
        response.data = { dokumenter: [], temaer: [], feilendeSystemer: [system] };
        render(<DokumentEgetVindu fnr="00000000000" />);

        expect(screen.getByText('Kunne ikke hente hele dokumentlisten. Prøv å laste siden på nytt.')).toBeVisible();
        expect(
            screen.queryByText('Fant ikke dokumentet for denne personen. Kontroller lenken.')
        ).not.toBeInTheDocument();
        expect(DokumentVisning).not.toHaveBeenCalled();
    }
);

it('viser at tilgangsregler begrenser dokumentlisten når dokumentet ikke finnes', () => {
    response.data = {
        dokumenter: [],
        temaer: [],
        feilendeSystemer: [ResultatSaksDokumenterFeilendeSystemer.JOARK_SIKKERHETSBEGRENSNING]
    };
    render(<DokumentEgetVindu fnr="00000000000" />);

    expect(
        screen.getByText('Dokumentlisten er begrenset av tilgangsregler. Dokumentet kan være skjult.')
    ).toBeVisible();
    expect(screen.queryByText('Fant ikke dokumentet for denne personen. Kontroller lenken.')).not.toBeInTheDocument();
    expect(DokumentVisning).not.toHaveBeenCalled();
});

it('åpner dokumentet når det finnes selv om dokumentlisten er ufullstendig', () => {
    response.data = {
        dokumenter: [journalpost],
        temaer: [],
        feilendeSystemer: [ResultatSaksDokumenterFeilendeSystemer.SAF]
    };
    render(<DokumentEgetVindu fnr="00000000000" />);

    expect(screen.getByText('Dokumentvisning')).toBeVisible();
});
