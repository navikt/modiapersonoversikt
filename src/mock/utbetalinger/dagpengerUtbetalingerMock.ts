import dayjs from 'dayjs';
import type { Utbetaling } from 'src/generated/modiapersonoversikt-api';
import { backendDatoformat } from 'src/utils/date-utils';

export function getDagpengerMockUtbetalinger(referansedato = dayjs().format(backendDatoformat)) {
    const sisteUtbetalingsdato = dayjs(referansedato).startOf('week').subtract(1, 'week').add(2, 'day');
    return [0, 1, 2, 3].map((index) => {
        const utbetalingsdato = sisteUtbetalingsdato.subtract((3 - index) * 14, 'day');
        const slutt = utbetalingsdato.subtract(3, 'day');
        const start = slutt.subtract(13, 'day');
        const meldeperiode = `${start.format('DD.MM.YYYY')} - ${slutt.format('DD.MM.YYYY')}`;
        const brutto = 9500;
        const skatt = -2375;
        return {
            utbetaltTil: 'DAGPENGER TESTPERSON',
            erUtbetaltTilPerson: true,
            erUtbetaltTilOrganisasjon: false,
            erUtbetaltTilSamhandler: false,
            nettobelop: brutto + skatt,
            posteringsdato: utbetalingsdato.format(backendDatoformat),
            utbetalingsdato: utbetalingsdato.format(backendDatoformat),
            forfallsdato: utbetalingsdato.format(backendDatoformat),
            melding: `Dagpenger for meldeperioden ${meldeperiode}`,
            metode: 'Bankkontooverføring',
            status: 'Utbetalt',
            ytelser: [
                {
                    type: 'Dagpenger',
                    arbeidsgiver: null,
                    periode: { start: start.format(backendDatoformat), slutt: slutt.format(backendDatoformat) },
                    bilagsnummer: `dagpenger-meldeperiode-${index + 1}`,
                    ytelseskomponentListe: [
                        {
                            ytelseskomponenttype: `Dagpenger ${meldeperiode}`,
                            satsbelop: 950,
                            satstype: 'Dagsats',
                            satsantall: 10,
                            ytelseskomponentbelop: brutto
                        }
                    ],
                    ytelseskomponentersum: brutto,
                    skattListe: [{ skattebelop: skatt }],
                    skattsum: skatt,
                    trekkListe: [],
                    trekksum: 0,
                    nettobelop: brutto + skatt
                }
            ]
        } satisfies Utbetaling;
    });
}
