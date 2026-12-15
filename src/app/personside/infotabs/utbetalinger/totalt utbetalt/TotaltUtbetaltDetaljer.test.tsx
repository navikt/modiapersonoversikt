import { render } from '@testing-library/react';
import { oppsummerUtbetalteYtelser } from '../../../../../components/Utbetaling/utils';
import { getAapMockScenario } from '../../../../../mock/utbetalinger/aapUtbetalingerMock';
import { statiskMockUtbetaling } from '../../../../../mock/utbetalinger/statiskMockUtbetaling';
import type { Utbetaling, UtbetalingerPeriode } from '../../../../../models/utbetalinger';
import { formatterDato } from '../../../../../utils/date-utils';
import { formaterNOK } from '../../../../../utils/string-utils';
import TotaltUtbetaltDetaljer from './TotaltUtbetaltDetaljer';

Date.now = () => new Date().getTime(); // for å motvirke Date.now() mock i setupTests.ts

const periode: UtbetalingerPeriode = {
    startDato: '17-05-1905',
    sluttDato: '17-05-1905'
};

const mockUtbetalingUtenUtbetaltDato: Utbetaling = {
    ...statiskMockUtbetaling,
    utbetalingsdato: null
};

const mockUtbetalingReturnertForSaksbehandling: Utbetaling = {
    ...statiskMockUtbetaling,
    status: 'Returnert til NAV for saksbehandling'
};

test('Filtrerer bort utbetalinger som ikke skal medregnes og viser totalt-utbetalt-detaljer riktig', () => {
    vi.useRealTimers();
    const visittkortheader = render(
        <TotaltUtbetaltDetaljer
            visDetaljer={true}
            toggleVisDetaljer={() => null}
            periode={periode}
            utbetalinger={[
                statiskMockUtbetaling,
                statiskMockUtbetaling,
                mockUtbetalingUtenUtbetaltDato,
                mockUtbetalingReturnertForSaksbehandling
            ]}
        />
    );

    const json = visittkortheader.asFragment();
    expect(json).toMatchSnapshot();
});

it('gir samme grupper, summer, perioder og komponentbeskrivelser som ny oppsummering', () => {
    const { utbetalinger } = getAapMockScenario('2026-09-28');
    const betalinger = [
        ...utbetalinger,
        {
            ...utbetalinger[0],
            ytelser: utbetalinger[0].ytelser.map((ytelse) => ({
                ...ytelse,
                periode: { start: '2025-12-01', slutt: '2025-12-14' }
            }))
        },
        { ...utbetalinger[1], status: 'Ligger hos banken' },
        { ...utbetalinger[2], status: 'Returnert til NAV for saksbehandling' }
    ];
    const { container } = render(
        <TotaltUtbetaltDetaljer
            utbetalinger={betalinger}
            periode={{ startDato: '2025-01-01', sluttDato: '2026-09-28' }}
            visDetaljer
            toggleVisDetaljer={() => undefined}
        />
    );
    const gammel = [...container.querySelectorAll('tbody')].map((gruppe) => {
        const celler = gruppe.querySelectorAll('tr > th, tr > td');
        return {
            ytelse: celler[0].textContent,
            brutto: celler[1].textContent,
            trekk: celler[2].textContent,
            netto: celler[3].textContent,
            periode: celler[4].textContent,
            komponenter: [...gruppe.querySelectorAll('dt')].map((beskrivelse) => ({
                type: beskrivelse.textContent,
                belop: beskrivelse.nextElementSibling?.textContent
            }))
        };
    });
    const ny = oppsummerUtbetalteYtelser(betalinger).map((rad) => ({
        ytelse: `${rad.type} ${rad.aar}`,
        brutto: formaterNOK(rad.brutto),
        trekk: formaterNOK(rad.trekk),
        netto: formaterNOK(rad.netto),
        periode: rad.periode ? `${formatterDato(rad.periode.fra)} - ${formatterDato(rad.periode.til)}` : null,
        komponenter: rad.komponenter.map((komponent) => ({ type: komponent.type, belop: formaterNOK(komponent.belop) }))
    }));

    expect(ny).toEqual(gammel);
    expect(ny.map((rad) => rad.ytelse)).toEqual(['Arbeidsavklaringspenger 2025', 'Arbeidsavklaringspenger 2026']);
});
