import { act, fireEvent, render, screen, within } from '@testing-library/react';
import dayjs from 'dayjs';
import { createStore, Provider } from 'jotai';
import { PeriodType } from 'src/components/DateFilters/types';
import { UtbetalingDetail } from 'src/components/Utbetaling/Detail';
import { utbetalingFilterAtom } from 'src/components/Utbetaling/Filter';
import { TotaltForPeriode } from 'src/components/Utbetaling/TotaltForPeriode';
import { Utbetalinger } from 'src/components/Utbetaling/Utbetalinger';
import { UtbetalingerPrint } from 'src/components/Utbetaling/UtbetalingerPrint';
import { formaterNOK } from 'src/components/Utbetaling/utils';
import type { Utbetaling, Ytelse } from 'src/generated/modiapersonoversikt-api';
import { aktivBrukerAtom } from 'src/lib/state/context';

const response = vi.hoisted(() => ({
    data: {
        utbetalinger: [] as Utbetaling[],
        periode: { startDato: '2026-09-01', sluttDato: '2026-09-30' }
    },
    isLoading: false,
    isError: false
}));
const routeSearch = vi.hoisted(() => ({ periode: undefined as string | undefined }));

vi.mock('@tanstack/react-router', () => ({ useSearch: () => routeSearch }));
vi.mock('src/lib/clients/modiapersonoversikt-api', () => ({ useUtbetalinger: () => response }));

const ytelse = (type: string): Ytelse => ({
    type,
    periode: { start: '2026-09-01', slutt: '2026-09-14' },
    ytelseskomponentListe: [
        { ytelseskomponenttype: `${type} grunnbeløp`, satsantall: 10, satsbelop: 150, ytelseskomponentbelop: 1500 }
    ],
    ytelseskomponentersum: 1500,
    trekkListe: [{ trekktype: 'Testtrekk', trekkbelop: -100 }],
    trekksum: -100,
    skattListe: [{ skattebelop: -300 }],
    skattsum: -300,
    nettobelop: 1100
});

const utbetaling = (dato: string, melding: string, type = 'Sykepenger'): Utbetaling => ({
    posteringsdato: dato,
    utbetalingsdato: dato,
    utbetaltTil: 'Testmottaker',
    konto: 'testkonto',
    melding,
    erUtbetaltTilPerson: true,
    erUtbetaltTilOrganisasjon: false,
    erUtbetaltTilSamhandler: false,
    metode: 'Bankkontooverføring',
    status: 'Utbetalt',
    nettobelop: 1100,
    ytelser: [ytelse(type)]
});

const renderUtbetalinger = (children = <TotaltForPeriode />) => {
    const store = createStore();
    store.set(aktivBrukerAtom, 'testperson');
    store.set(utbetalingFilterAtom, {
        dateRange: { from: dayjs('2026-09-01'), to: dayjs('2026-09-30') },
        periodeType: PeriodType.CUSTOM,
        ytelseTyper: ['Sykepenger']
    });
    const result = render(<Provider store={store}>{children}</Provider>, {
        container: document.body.appendChild(Object.assign(document.createElement('div'), { id: 'root' }))
    });
    return { ...result, store };
};

const getPrintDocument = () => {
    const document = window.document.querySelector('.printHeader')?.parentElement;
    if (!document) throw new Error('Fant ikke utskriftsdokumentet');
    return document;
};

beforeEach(() => {
    vi.stubGlobal('print', vi.fn());
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-28T12:00:00'));
    response.data.utbetalinger = [
        utbetaling('2026-09-10', 'Eldre post'),
        utbetaling('2026-09-20', 'Nyeste post'),
        { ...utbetaling('2026-09-10', 'Ikke utbetalt'), status: 'Ligger hos banken' },
        utbetaling('2026-08-31', 'Utenfor perioden'),
        utbetaling('2026-09-20', 'Annen ytelse', 'Dagpenger')
    ];
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    routeSearch.periode = undefined;
    document.getElementById('root')?.remove();
});

it('skriver ut oversikten og alle filtrerte poster i én dialog, i samme rekkefølge som listen', () => {
    const { container } = renderUtbetalinger();
    expect(container.querySelector('.utbetalinger-detaljutskrift')).not.toBeInTheDocument();

    const print = vi.spyOn(window, 'print').mockImplementation(() => {
        const document = getPrintDocument();
        const detaljer = within(document).getAllByRole('region');
        expect(detaljer).toHaveLength(3);
        expect(detaljer[0]).toHaveTextContent('Nyeste post');
        expect(detaljer[1]).toHaveTextContent('Eldre post');
        expect(detaljer[2]).toHaveTextContent('Ikke utbetalt');
        expect(document).not.toHaveTextContent('Utenfor perioden');
        expect(document).not.toHaveTextContent('Annen ytelse');
        expect(within(document).getAllByText(/Totalt utbetalt for periode:/)).toHaveLength(1);
        expect(within(document).getAllByText(/Fødselsnummer:/)).toHaveLength(1);
        expect(
            within(document)
                .getByText(/Totalt utbetalt for periode:/)
                .compareDocumentPosition(detaljer[0])
        ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        const summer = document.querySelector('.utbetalinger-oppsummering');
        expect(summer).toHaveTextContent(formaterNOK(2200).replace(/\s/g, ' '));
        expect(detaljer[2]).toHaveTextContent('Status: Ligger hos banken');
        expect(container).toHaveClass('print-hide');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Skriv ut med alle detaljer' }));
    act(() => vi.runOnlyPendingTimers());
    expect(print).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.printHeader')).not.toBeInTheDocument();
    expect(container).not.toHaveClass('print-hide');
});

it('beholder alle ytelsene i en valgt utbetaling og samme detaljer som enkeltutskriften', () => {
    const betaling = {
        ...utbetaling('2026-09-20', 'Testmelding'),
        ytelser: [ytelse('Sykepenger'), ytelse('Dagpenger')]
    };
    response.data.utbetalinger = [betaling];
    renderUtbetalinger();
    const enkeltutskrift = render(<UtbetalingDetail utbetaling={betaling} />);
    const detaljer = enkeltutskrift.container.textContent;
    enkeltutskrift.unmount();

    const print = vi.spyOn(window, 'print').mockImplementation(() => {
        const seksjon = within(getPrintDocument()).getByRole('region');
        expect(seksjon.textContent).toContain(detaljer);
        for (const tekst of ['testkonto', 'Testmelding', 'Bankkontooverføring', 'Testtrekk', 'Total skatt']) {
            expect(seksjon).toHaveTextContent(tekst);
        }
        expect(within(seksjon).getAllByRole('columnheader', { name: 'Antall' })).toHaveLength(2);
        expect(within(seksjon).getAllByRole('columnheader', { name: 'Satsbeløp' })).toHaveLength(2);
        expect(seksjon).toHaveTextContent('Dagpenger grunnbeløp');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Skriv ut med alle detaljer' }));
    act(() => vi.runOnlyPendingTimers());
    expect(print).toHaveBeenCalledTimes(1);
});

it('veksler mellom oversikt og detaljer uten at gamle poster eller valg følger med', () => {
    const { store } = renderUtbetalinger();
    const print = vi.spyOn(window, 'print');

    for (const medDetaljer of [false, true, false]) {
        print.mockImplementationOnce(() => {
            expect(within(getPrintDocument()).queryAllByRole('region')).toHaveLength(medDetaljer ? 3 : 0);
        });
        fireEvent.click(screen.getByRole('button', { name: medDetaljer ? 'Skriv ut med alle detaljer' : 'Skriv ut' }));
        act(() => vi.runOnlyPendingTimers());
    }

    act(() => {
        store.set(aktivBrukerAtom, 'ny-testperson');
        store.set(utbetalingFilterAtom, (filter) => ({ ...filter, ytelseTyper: ['Dagpenger'] }));
    });
    print.mockImplementationOnce(() => {
        const document = getPrintDocument();
        expect(within(document).getAllByRole('region')).toHaveLength(1);
        expect(document).toHaveTextContent('Annen ytelse');
        expect(document).not.toHaveTextContent('Nyeste post');
        expect(document).toHaveTextContent('Fødselsnummer: ny-testperson');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Skriv ut med alle detaljer' }));
    act(() => vi.runOnlyPendingTimers());
    expect(print).toHaveBeenCalledTimes(4);
});

it('følger lenkeperioden siste30 fremfor perioden i filteret', () => {
    routeSearch.periode = 'siste30';
    const { store } = renderUtbetalinger();
    act(() => {
        store.set(utbetalingFilterAtom, (filter) => ({
            ...filter,
            dateRange: { from: dayjs('2025-01-01'), to: dayjs('2025-12-31') }
        }));
    });
    const print = vi.spyOn(window, 'print').mockImplementation(() => {
        expect(within(getPrintDocument()).getAllByRole('region')).toHaveLength(4);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Skriv ut med alle detaljer' }));
    act(() => vi.runOnlyPendingTimers());
    expect(print).toHaveBeenCalledTimes(1);
});

it('tar med lukkede perioder og bevarer utskrift av bare én utbetaling', () => {
    response.data.utbetalinger = [utbetaling('2026-09-20', 'Åpen måned'), utbetaling('2026-08-20', 'Lukket måned')];
    const { store } = renderUtbetalinger(<Utbetalinger />);
    act(() => {
        store.set(utbetalingFilterAtom, (filter) => ({
            ...filter,
            dateRange: { from: dayjs('2026-08-01'), to: dayjs('2026-09-30') }
        }));
    });
    const print = vi.spyOn(window, 'print').mockImplementationOnce(() => {
        expect(within(getPrintDocument()).getAllByRole('region')).toHaveLength(2);
        expect(getPrintDocument()).toHaveTextContent('Lukket måned');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Skriv ut med alle detaljer' }));
    act(() => vi.runOnlyPendingTimers());

    print.mockImplementationOnce(() => {
        expect(getPrintDocument()).toHaveTextContent('Åpen måned');
        expect(getPrintDocument()).not.toHaveTextContent('Lukket måned');
        expect(getPrintDocument()).not.toHaveTextContent('Totalt utbetalt for periode:');
    });
    fireEvent.click(screen.getAllByRole('button', { name: 'Skriv ut utbetalingsdetaljer' })[0]);
    act(() => vi.runOnlyPendingTimers());
    expect(print).toHaveBeenCalledTimes(2);
});

it('tilbyr ikke utskrift når filteret ikke gir noen poster', () => {
    response.data.utbetalinger = [];
    renderUtbetalinger(<Utbetalinger />);
    expect(screen.getByText('Ingen resultat')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Skriv ut/ })).not.toBeInTheDocument();
});

it('sorterer en kopi og beholder poster med samme dato og ytelsestype', () => {
    const betalinger = [
        utbetaling('2026-09-10', 'Første'),
        utbetaling('2026-09-20', 'Andre'),
        { ...utbetaling('2026-09-10', 'Tredje'), utbetalingsdato: undefined, forfallsdato: '2026-09-15' }
    ];
    const original = structuredClone(betalinger);
    render(<UtbetalingerPrint utbetalinger={betalinger} />);
    expect(betalinger).toEqual(original);
    const seksjoner = screen.getAllByRole('region');
    expect(seksjoner).toHaveLength(3);
    expect(seksjoner[0]).toHaveTextContent('Andre');
    expect(seksjoner[1]).toHaveTextContent('15.09.2026 (forfall)');
    expect(seksjoner[2]).toHaveTextContent('Første');
});
