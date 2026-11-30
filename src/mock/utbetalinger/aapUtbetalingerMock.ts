import dayjs from 'dayjs';
import type { Utbetaling } from 'src/generated/modiapersonoversikt-api';
import type { Arbeidsavklaringspenger } from 'src/models/ytelse/arbeidsavklaringspenger';
import { backendDatoformat } from 'src/utils/date-utils';

export function getAapMockScenario(referansedato = dayjs().format(backendDatoformat)) {
    const sisteUtbetalingsdato = dayjs(referansedato).startOf('week').subtract(1, 'week').add(2, 'day');
    const start = sisteUtbetalingsdato.subtract(114, 'day');
    const vedtak: Arbeidsavklaringspenger[] = [0, 1].map((index) => ({
        vedtakId: `aap-sammenhengende-${index + 1}`,
        saksnummer: 'aap-sak-sammenhengende',
        vedtaksdato: start
            .add(index * 56, 'day')
            .subtract(7, 'day')
            .format(backendDatoformat),
        periode: {
            fraOgMedDato: start.add(index * 56, 'day').format(backendDatoformat),
            tilOgMedDato: start.add(index * 56 + 55, 'day').format(backendDatoformat)
        },
        rettighetsType: 'AAP',
        status: 'AVSLUTTET',
        kildesystem: 'KELVIN',
        dagsats: 1000 + index * 100,
        barnMedStonad: 2,
        barnetillegg: 74,
        beregningsgrunnlag: 390000 + index * 39000
    }));
    const utbetalinger = vedtak.flatMap((vedtak, vedtaksIndex) =>
        [0, 1, 2, 3].map((meldeperiodeIndex) => {
            const meldeperiodeStart = start.add(vedtaksIndex * 56 + meldeperiodeIndex * 14, 'day');
            const meldeperiodeSlutt = meldeperiodeStart.add(13, 'day');
            const utbetalingsdato = meldeperiodeSlutt.add(3, 'day').format(backendDatoformat);
            const meldeperiode = `${meldeperiodeStart.format('DD.MM.YYYY')} - ${meldeperiodeSlutt.format('DD.MM.YYYY')}`;
            const ytelseskomponentListe = [
                {
                    ytelseskomponenttype: `Arbeidsavklaringspenger ${meldeperiode}`,
                    satsbelop: vedtak.dagsats,
                    satstype: 'Dagsats',
                    satsantall: 10,
                    ytelseskomponentbelop: vedtak.dagsats * 10
                },
                {
                    ytelseskomponenttype: `Barnetillegg ${meldeperiode}`,
                    satsbelop: vedtak.barnetillegg,
                    satstype: 'Dagsats',
                    satsantall: 10,
                    ytelseskomponentbelop: vedtak.barnetillegg * 10
                }
            ];
            const brutto = ytelseskomponentListe.reduce((sum, komponent) => sum + komponent.ytelseskomponentbelop, 0);
            const skatt = -brutto * 0.25;
            return {
                utbetaltTil: 'AAP TESTPERSON',
                erUtbetaltTilPerson: true,
                erUtbetaltTilOrganisasjon: false,
                erUtbetaltTilSamhandler: false,
                nettobelop: brutto + skatt,
                posteringsdato: utbetalingsdato,
                utbetalingsdato,
                forfallsdato: utbetalingsdato,
                melding: `AAP for meldeperioden ${meldeperiodeStart.format(backendDatoformat)} til ${meldeperiodeSlutt.format(backendDatoformat)}`,
                metode: 'Bankkontooverføring',
                status: 'Utbetalt',
                ytelser: [
                    {
                        type: 'Arbeidsavklaringspenger',
                        ytelseskomponentListe,
                        ytelseskomponentersum: brutto,
                        skattListe: [{ skattebelop: skatt }],
                        skattsum: skatt,
                        trekkListe: [],
                        trekksum: 0,
                        nettobelop: brutto + skatt,
                        periode: {
                            start: meldeperiodeStart.format(backendDatoformat),
                            slutt: meldeperiodeSlutt.format(backendDatoformat)
                        },
                        bilagsnummer: `${vedtak.vedtakId}-meldeperiode-${meldeperiodeIndex + 1}`,
                        arbeidsgiver: null
                    }
                ]
            } satisfies Utbetaling;
        })
    );
    return { vedtak, utbetalinger };
}
