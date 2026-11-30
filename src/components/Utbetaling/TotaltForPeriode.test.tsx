import { fireEvent, render, screen, within } from '@testing-library/react';
import type { Utbetaling } from 'src/generated/modiapersonoversikt-api';
import { getAapMockScenario } from 'src/mock/utbetalinger/aapUtbetalingerMock';
import { formaterNOK } from 'src/utils/string-utils';
import { TotaltForPeriode } from './TotaltForPeriode';

const data = vi.hoisted(() => ({
    utbetalinger: [] as Utbetaling[],
    periode: { startDato: '2026-09-01', sluttDato: '2026-09-30' }
}));

vi.mock('src/components/Utbetaling/utils', async (importOriginal) => {
    const actual = await importOriginal<typeof import('src/components/Utbetaling/utils')>();
    return {
        ...actual,
        useFilterUtbetalinger: () => ({ data })
    };
});

beforeEach(() => {
    data.utbetalinger = [
        {
            posteringsdato: '2026-09-20',
            utbetalingsdato: '2026-09-21',
            erUtbetaltTilPerson: true,
            erUtbetaltTilOrganisasjon: false,
            erUtbetaltTilSamhandler: false,
            nettobelop: 1200,
            metode: 'Bankkontooverføring',
            status: 'Utbetalt',
            ytelser: [
                {
                    type: 'Sykepenger',
                    ytelseskomponentersum: 1000,
                    skattsum: -200,
                    trekksum: -50,
                    nettobelop: 750,
                    ytelseskomponentListe: [{ ytelseskomponenttype: 'Sykepenger', ytelseskomponentbelop: 1000 }],
                    skattListe: [],
                    trekkListe: [],
                    periode: { start: '2026-09-30', slutt: '2026-09-01' }
                },
                {
                    type: 'Dagpenger',
                    ytelseskomponentersum: 500,
                    skattsum: -50,
                    trekksum: 0,
                    nettobelop: 450,
                    ytelseskomponentListe: [{ ytelseskomponenttype: 'Dagpenger', ytelseskomponentbelop: 500 }],
                    skattListe: [],
                    trekkListe: [],
                    periode: { start: '2026-01-01', slutt: '2026-04-30' }
                }
            ]
        }
    ];
});

it('viser perioden i en egen kolonne på skjerm og i utskrift', () => {
    const { container } = render(<TotaltForPeriode />);
    expect(screen.getByRole('heading', { name: /Totalt utbetalt for valgt periode \(.+\)/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Beløp per ytelse' }));

    for (const selector of ['.print-hide table', '.print-only table']) {
        const tabell = container.querySelector<HTMLTableElement>(selector);
        if (!tabell) throw new Error('Fant ikke sammendragstabellen');
        expect(
            within(tabell)
                .getAllByRole('columnheader')
                .map((celle) => celle.textContent)
        ).toEqual(['Ytelse', expect.stringContaining('Periode'), 'Brutto', 'Trekk', 'Utbetalt']);
        expect(within(tabell).getByText('Sykepenger 2026')).toBeInTheDocument();
        expect(within(tabell).getByText('Dagpenger 2026')).toBeInTheDocument();
        expect(within(tabell).getByText('01.09.2026 - 30.09.2026')).toBeInTheDocument();
        expect(within(tabell).getByText('01.01.2026 - 30.04.2026')).toBeInTheDocument();
        const gruppe = within(tabell).getByRole('rowgroup', { name: 'Sykepenger 2026' });
        const rader = within(gruppe).getAllByRole('row');
        expect(rader[0].children[1]).toHaveTextContent('01.09.2026 - 30.09.2026');
        expect(rader[0].children[2]).toHaveTextContent(formaterNOK(1000).replace(/\s/g, ' '));
        expect(rader[1].children[1]).toBeEmptyDOMElement();
        expect(rader[1].children[2]).toHaveTextContent(formaterNOK(1000).replace(/\s/g, ' '));
    }
});

it('viser hjelpeteksten til periodekolonnen', () => {
    const { container } = render(<TotaltForPeriode />);
    fireEvent.click(screen.getByRole('button', { name: 'Beløp per ytelse' }));
    const tabell = container.querySelector<HTMLTableElement>('.print-hide table');
    if (!tabell) throw new Error('Fant ikke sammendragstabellen');
    fireEvent.click(within(tabell).getByRole('button', { name: 'Om perioden' }));
    expect(
        within(tabell).getByText(
            'Tidligste og seneste dato for utbetaling fra ytelsen. Det kan ha vært opphold i perioden.'
        )
    ).toBeVisible();
});

it('viser AAP og barnetillegg som summerte komponenter, ikke enkeltutbetalinger', () => {
    data.utbetalinger = getAapMockScenario('2026-09-28').utbetalinger;
    for (const betaling of data.utbetalinger) {
        betaling.ytelser[0].ytelseskomponentListe[0].ytelseskomponenttype = 'Arbeidsavklaringspenger';
        betaling.ytelser[0].ytelseskomponentListe[1].ytelseskomponenttype = 'Barnetillegg';
    }
    const { container } = render(<TotaltForPeriode />);
    fireEvent.click(screen.getByRole('button', { name: 'Beløp per ytelse' }));

    for (const selector of ['.print-hide table', '.print-only table']) {
        const tabell = container.querySelector<HTMLTableElement>(selector);
        if (!tabell) throw new Error('Fant ikke sammendragstabellen');
        const gruppe = within(tabell).getByRole('rowgroup', { name: 'Arbeidsavklaringspenger 2026' });
        const rader = within(gruppe).getAllByRole('row');
        expect(rader).toHaveLength(3);
        expect(rader[0]).toHaveTextContent(formaterNOK(89920).replace(/\s/g, ' '));
        expect(rader[0]).toHaveTextContent(formaterNOK(-22480).replace(/\s/g, ' '));
        expect(rader[0]).toHaveTextContent(formaterNOK(67440).replace(/\s/g, ' '));
        expect(within(rader[1]).getByRole('rowheader', { name: 'Arbeidsavklaringspenger' })).toBeInTheDocument();
        expect(rader[1]).toHaveTextContent(formaterNOK(84000).replace(/\s/g, ' '));
        expect(within(rader[2]).getByRole('rowheader', { name: 'Barnetillegg' })).toBeInTheDocument();
        expect(rader[2]).toHaveTextContent(formaterNOK(5920).replace(/\s/g, ' '));
        expect(within(tabell).queryByRole('columnheader', { name: 'Satsbeløp' })).not.toBeInTheDocument();
        expect(within(tabell).queryByRole('columnheader', { name: 'Dato' })).not.toBeInTheDocument();
    }
});

it('teller bare utbetalte poster i hovedsummer og sammendrag, med skatt inkludert i trekk', () => {
    data.utbetalinger.push({
        ...data.utbetalinger[0],
        status: 'Ligger hos banken',
        ytelser: [{ ...data.utbetalinger[0].ytelser[0], type: 'Tiltakspenger', nettobelop: 40000 }]
    });
    const { container } = render(<TotaltForPeriode />);
    const hovedsummer = container.querySelector<HTMLElement>('.utbetalinger-oppsummering');
    if (!hovedsummer) throw new Error('Fant ikke hovedsummene');
    expect(hovedsummer).toHaveTextContent(formaterNOK(1500).replace(/\s/g, ' '));
    expect(hovedsummer).toHaveTextContent(formaterNOK(-300).replace(/\s/g, ' '));
    expect(hovedsummer).toHaveTextContent(formaterNOK(1200).replace(/\s/g, ' '));
    expect(within(hovedsummer).queryByText('Skattetrekk')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Beløp per ytelse' }));
    expect(screen.queryByText(/Tiltakspenger/)).not.toBeInTheDocument();
});

it('viser tydelig når ingen poster er utbetalt', () => {
    data.utbetalinger[0].status = 'Returnert til NAV for saksbehandling';
    render(<TotaltForPeriode />);
    expect(screen.getByText('Ingen utbetalte poster for valgt periode.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Beløp per ytelse' })).not.toBeInTheDocument();
});

it('viser manglende periode og komponentdetaljer uten å finne på et år', () => {
    data.utbetalinger[0].ytelser = [
        {
            ...data.utbetalinger[0].ytelser[0],
            periode: null,
            ytelseskomponentListe: []
        }
    ];
    const { container } = render(<TotaltForPeriode />);
    fireEvent.click(screen.getByRole('button', { name: 'Beløp per ytelse' }));
    const tabell = container.querySelector<HTMLTableElement>('.print-hide table');
    if (!tabell) throw new Error('Fant ikke sammendragstabellen');
    const gruppe = within(tabell).getByRole('rowgroup', { name: 'Sykepenger Ukjent år' });
    expect(within(gruppe).getByText('Periode ikke tilgjengelig')).toBeInTheDocument();
    expect(within(gruppe).getByText('Komponentdetaljer ikke tilgjengelig')).toBeInTheDocument();
});
