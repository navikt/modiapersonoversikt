import dayjs from 'dayjs';
import { aremark } from 'src/mock/persondata/aremark';
import { getMockArbeidsavklaringspengerResponse } from 'src/mock/ytelse/arbeidsavklaringspengerMock';
import { getAapMockScenario } from './aapUtbetalingerMock';
import { getDagpengerMockUtbetalinger } from './dagpengerUtbetalingerMock';
import { getMockUtbetalinger } from './utbetalinger-mock';

afterEach(() => {
    vi.useRealTimers();
});

it('lager to sammenhengende vedtaksperioder med fire meldeperioder og utbetalinger hver', () => {
    const { vedtak, utbetalinger } = getAapMockScenario('2026-11-27');

    expect(vedtak).toHaveLength(2);
    expect(utbetalinger).toHaveLength(8);
    expect(new Set(vedtak.map((periode) => periode.vedtakId)).size).toBe(2);
    expect(new Set(utbetalinger.map((betaling) => betaling.ytelser[0].bilagsnummer)).size).toBe(8);
    expect(dayjs(vedtak[1].periode.fraOgMedDato).diff(vedtak[0].periode.tilOgMedDato, 'day')).toBe(1);
    for (const [index, periode] of vedtak.entries()) {
        const betalinger = utbetalinger.slice(index * 4, index * 4 + 4);
        expect(betalinger[0].ytelser[0].periode.start).toBe(periode.periode.fraOgMedDato);
        expect(betalinger[3].ytelser[0].periode.slutt).toBe(periode.periode.tilOgMedDato);
        expect(dayjs(periode.periode.tilOgMedDato).diff(periode.periode.fraOgMedDato, 'day')).toBe(55);
    }
    for (const [index, betaling] of utbetalinger.entries()) {
        const ytelse = betaling.ytelser[0];
        expect(dayjs(ytelse.periode.slutt).diff(ytelse.periode.start, 'day')).toBe(13);
        expect(dayjs(ytelse.periode.start).day()).toBe(1);
        expect(dayjs(betaling.utbetalingsdato).diff(ytelse.periode.slutt, 'day')).toBe(3);
        expect(dayjs(betaling.utbetalingsdato).isAfter('2026-11-27')).toBe(false);
        expect(dayjs(betaling.posteringsdato).isBefore('2024-11-27')).toBe(false);
        if (index > 0) {
            expect(dayjs(betaling.utbetalingsdato).diff(utbetalinger[index - 1].utbetalingsdato, 'day')).toBe(14);
            expect(dayjs(ytelse.periode.start).diff(utbetalinger[index - 1].ytelser[0].periode.slutt, 'day')).toBe(1);
        }
        const meldeperiode = `${dayjs(ytelse.periode.start).format('DD.MM.YYYY')} - ${dayjs(ytelse.periode.slutt).format('DD.MM.YYYY')}`;
        expect(ytelse.ytelseskomponentListe.map((komponent) => komponent.ytelseskomponenttype)).toEqual([
            `Arbeidsavklaringspenger ${meldeperiode}`,
            `Barnetillegg ${meldeperiode}`
        ]);
        const brutto = ytelse.ytelseskomponentListe.reduce((sum, komponent) => {
            expect(komponent.ytelseskomponentbelop).toBe(komponent.satsbelop * komponent.satsantall);
            return sum + komponent.ytelseskomponentbelop;
        }, 0);
        expect(ytelse.ytelseskomponentersum).toBe(brutto);
        expect(ytelse.skattsum).toBe(ytelse.skattListe.reduce((sum, skatt) => sum + skatt.skattebelop, 0));
        expect(ytelse.nettobelop).toBe(brutto + ytelse.skattsum + ytelse.trekksum);
        expect(betaling.nettobelop).toBe(ytelse.nettobelop);
    }
});

it('kobler scenarioet inn i vanlige mockresponser og filtrerer bort betalinger utenfor valgt periode', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-27T12:00:00'));
    const scenario = getAapMockScenario();
    const respons = getMockUtbetalinger(aremark.personIdent, '2024-11-27', '2026-11-27');
    const aap = respons.utbetalinger.filter((betaling) =>
        betaling.ytelser?.some((ytelse) => ytelse.type === 'Arbeidsavklaringspenger')
    );
    expect(aap).toEqual(scenario.utbetalinger);
    expect(
        respons.utbetalinger.filter((betaling) => betaling.ytelser?.some((ytelse) => ytelse.type === 'Dagpenger'))
    ).toEqual(getDagpengerMockUtbetalinger());
    expect(getMockArbeidsavklaringspengerResponse(aremark.personIdent)).toEqual(
        expect.arrayContaining(scenario.vedtak)
    );

    const sisteDato = scenario.utbetalinger[7].posteringsdato;
    const sisteBetaling = getMockUtbetalinger(aremark.personIdent, sisteDato, sisteDato);
    expect(
        sisteBetaling.utbetalinger.filter((betaling) =>
            betaling.ytelser?.some((ytelse) => ytelse.type === 'Arbeidsavklaringspenger')
        )
    ).toEqual([scenario.utbetalinger[7]]);
});

it('lager unike komponenttyper per meldeperiode for AAP og dagpenger', () => {
    const aap = getAapMockScenario('2026-11-27').utbetalinger;
    const dagpenger = getDagpengerMockUtbetalinger('2026-11-27');
    expect(dagpenger).toHaveLength(4);
    for (const betalinger of [aap, dagpenger]) {
        const komponenttyper = betalinger.flatMap((betaling) =>
            betaling.ytelser.flatMap((ytelse) =>
                ytelse.ytelseskomponentListe.map((komponent) => komponent.ytelseskomponenttype)
            )
        );
        expect(new Set(komponenttyper).size).toBe(komponenttyper.length);
    }
    for (const [index, betaling] of dagpenger.entries()) {
        const ytelse = betaling.ytelser[0];
        const komponent = ytelse.ytelseskomponentListe[0];
        expect(komponent.ytelseskomponenttype).toBe(
            `Dagpenger ${dayjs(ytelse.periode.start).format('DD.MM.YYYY')} - ${dayjs(ytelse.periode.slutt).format('DD.MM.YYYY')}`
        );
        expect(dayjs(ytelse.periode.slutt).diff(ytelse.periode.start, 'day')).toBe(13);
        expect(dayjs(betaling.utbetalingsdato).diff(ytelse.periode.slutt, 'day')).toBe(3);
        expect(ytelse.ytelseskomponentersum).toBe(komponent.satsbelop * komponent.satsantall);
        expect(betaling.nettobelop).toBe(ytelse.ytelseskomponentersum + ytelse.skattsum);
        if (index > 0) {
            expect(dayjs(ytelse.periode.start).diff(dagpenger[index - 1].ytelser[0].periode.slutt, 'day')).toBe(1);
        }
    }
});
