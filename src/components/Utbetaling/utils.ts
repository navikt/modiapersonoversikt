import { useSearch } from '@tanstack/react-router';
import dayjs from 'dayjs';
import { useAtomValue } from 'jotai';
import { getPeriodeFromYtelser } from 'src/app/personside/infotabs/utbetalinger/utils/utbetalinger-utils';
import { getPeriodFromOption } from 'src/components/DateFilters/DatePeriodSelector';
import { PeriodType } from 'src/components/DateFilters/types';
import { type UtbetalingFilter, utbetalingFilterAtom } from 'src/components/Utbetaling/Filter';
import { errorPlaceholder, type QueryResult, responseErrorMessage } from 'src/components/ytelser/utils';
import { useUtbetalinger } from 'src/lib/clients/modiapersonoversikt-api';
import type {
    Utbetaling,
    UtbetalingerResponseDto,
    Ytelse,
    YtelseKomponent
} from 'src/lib/types/modiapersonoversikt-api';
import type { Periode } from 'src/models/tid';
import { datoSynkende, datoVerbose, formatterDato } from 'src/utils/date-utils';
import { type Group, groupBy } from 'src/utils/groupArray';
import { sorterAlfabetisk } from 'src/utils/string-utils';

const filterUtbetalinger = (utbetalinger: Utbetaling[], filters: UtbetalingFilter): Utbetaling[] => {
    const { ytelseTyper, dateRange } = filters;

    if (utbetalinger.length === 0) {
        return [];
    }

    let filteredList = utbetalinger;
    if (ytelseTyper?.length) {
        filteredList = filteredList.filter((utbetaling) =>
            utbetaling.ytelser.some((item) => ytelseTyper.includes(getYtelseTema(item)))
        );
    }

    if (dateRange?.from && dateRange?.to) {
        filteredList = filteredList.filter((utbetaling) => {
            const dato = dayjs(utbetaling.posteringsdato);
            return dato.isValid() && !dato.isBefore(dateRange.from, 'day') && !dato.isAfter(dateRange.to, 'day');
        });
    }

    return filteredList;
};

type FilteredUtbetalingerResponse = UtbetalingerResponseDto & { alleUtbetalinger: Utbetaling[] };

export const useFilterUtbetalinger = (): QueryResult<FilteredUtbetalingerResponse> => {
    const filters = useAtomValue(utbetalingFilterAtom);
    const { periode } = useSearch({ from: '/new/person/utbetaling' });
    const dateRange = periode === 'siste30' ? getPeriodFromOption(PeriodType.LAST_30_DAYS) : filters.dateRange;
    const startDato = (dateRange.from ?? dayjs().subtract(2, 'year')).startOf('day').format('YYYY-MM-DD');
    const sluttDato = (dateRange.to ?? dayjs()).endOf('day').format('YYYY-MM-DD');
    const utbetalingerResponse = useUtbetalinger(startDato, sluttDato);

    const utbetalinger = utbetalingerResponse?.data?.utbetalinger ?? [];
    const errorMessages = [errorPlaceholder(utbetalingerResponse, responseErrorMessage('utbetalinger'))];
    const sortedUtbetalinger = utbetalinger.toSorted(datoSynkende((t) => t.posteringsdato));

    return {
        ...utbetalingerResponse,
        data: {
            ...utbetalingerResponse.data,
            utbetalinger: filterUtbetalinger(sortedUtbetalinger, { ...filters, dateRange }),
            alleUtbetalinger: sortedUtbetalinger
        },
        errorMessages: errorMessages.filter(Boolean)
    } as QueryResult<FilteredUtbetalingerResponse>;
};

const getNettoSumYtelser = (ytelser: Ytelse[]): number => {
    return ytelser.reduce((acc: number, ytelse: Ytelse) => acc + ytelse.nettobelop, 0);
};

export const getBruttoSumYtelser = (ytelser: Ytelse[]): number => {
    return ytelser.reduce((acc: number, ytelse: Ytelse) => acc + ytelse.ytelseskomponentersum, 0);
};

export const getTrekkOgSkattSumYtelser = (ytelser: Ytelse[]): number => {
    return ytelser.reduce((acc: number, ytelse: Ytelse) => acc + ytelse.skattsum + ytelse.trekksum, 0);
};

const getSkattSumYtelser = (ytelser: Ytelse[]): number => {
    return ytelser.reduce((acc: number, ytelse: Ytelse) => acc + ytelse.skattsum, 0);
};

const getTrekkSumYtelser = (ytelser: Ytelse[]): number => {
    return ytelser.reduce((acc: number, ytelse: Ytelse) => acc + ytelse.trekksum, 0);
};

const reduceUtbetlingerTilYtelser = (utbetalinger: Utbetaling[]): Ytelse[] => {
    return utbetalinger.flatMap((utbetaling) => utbetaling.ytelser ?? []);
};

export interface YtelseOppsummering {
    type: string;
    aar: number | null;
    brutto: number;
    trekk: number;
    netto: number;
    periode: Periode | null;
    komponenter: { type: string; belop: number }[];
}

export const getYtelseTema = (ytelse: Pick<Ytelse, 'type'>): string => ytelse.type?.trim() || 'Mangler tema';

export const erUtbetalt = (utbetaling: Utbetaling): boolean => utbetaling.status.toLowerCase() === 'utbetalt';

const getYtelseAar = (ytelse: Ytelse): number | null => {
    const slutt = ytelse.periode?.slutt;
    return slutt && dayjs(slutt).isValid() ? dayjs(slutt).year() : null;
};

export const oppsummerUtbetalteYtelser = (utbetalinger: Utbetaling[]): YtelseOppsummering[] => {
    const ytelser = reduceUtbetlingerTilYtelser(utbetalinger.filter(erUtbetalt));
    const grupper: Group<Ytelse> = Object.create(null);
    const ytelserGruppert = ytelser.reduce<Group<Ytelse>>(
        groupBy<Ytelse>((ytelse) => `${getYtelseTema(ytelse)} ${getYtelseAar(ytelse) ?? 'Ukjent år'}`),
        grupper
    );

    return Object.entries(ytelserGruppert)
        .sort(([a], [b]) => sorterAlfabetisk(a, b))
        .map(([, ytelser]) => {
            const komponenter = ytelser.flatMap((ytelse) => {
                if (!Array.isArray(ytelse.ytelseskomponentListe)) {
                    throw new Error('Ytelse mangler ytelseskomponenter');
                }
                return ytelse.ytelseskomponentListe;
            });
            const komponentGrupper: Group<YtelseKomponent> = Object.create(null);
            const komponenterGruppert = komponenter.reduce<Group<YtelseKomponent>>(
                groupBy<YtelseKomponent>((komponent) => komponent.ytelseskomponenttype),
                komponentGrupper
            );
            const ytelserMedPeriode = ytelser.filter((ytelse) => ytelse.periode);
            return {
                type: getYtelseTema(ytelser[0]),
                aar: getYtelseAar(ytelser[0]),
                brutto: getBruttoSumYtelser(ytelser),
                trekk: getTrekkOgSkattSumYtelser(ytelser),
                netto: getNettoSumYtelser(ytelser),
                periode: ytelserMedPeriode.length > 0 ? getPeriodeFromYtelser(ytelserMedPeriode) : null,
                komponenter: Object.entries(komponenterGruppert).map(([type, komponenter]) => ({
                    type,
                    belop: komponenter.reduce((sum, komponent) => sum + komponent.ytelseskomponentbelop, 0)
                }))
            };
        });
};

export const formaterNOK = (belop: number): string => {
    return belop.toLocaleString('no', { minimumFractionDigits: 2 });
};

export const summertNettobelopFraUtbetalinger = (utbetalinger: Utbetaling[]): number => {
    const ytelser = reduceUtbetlingerTilYtelser(utbetalinger);
    return getNettoSumYtelser(ytelser);
};

export const summertBruttobelopFraUtbetalinger = (utbetalinger: Utbetaling[]): number => {
    const ytelser = reduceUtbetlingerTilYtelser(utbetalinger);
    return getBruttoSumYtelser(ytelser);
};

export const getAlleYtelseTyper = (utbetalinger: Utbetaling[]): string[] => {
    const ytelser = reduceUtbetlingerTilYtelser(utbetalinger);
    return ytelser.map(getYtelseTema).unique();
};

export const summertSkattBelopFraUtbetalinger = (utbetalinger: Utbetaling[]): number => {
    const ytelser = reduceUtbetlingerTilYtelser(utbetalinger);
    return getSkattSumYtelser(ytelser);
};

export const summertTrekkBelopFraUtbetalinger = (utbetalinger: Utbetaling[]): number => {
    const ytelser = reduceUtbetlingerTilYtelser(utbetalinger);
    return getTrekkSumYtelser(ytelser);
};

export const getUtbetalingId = (utbetaling: Utbetaling) =>
    `${utbetaling.ytelser?.map((item) => item.type?.replace(/\s+/g, ''))?.join('')}${utbetaling.posteringsdato}`;

export function getGjeldendeDatoForUtbetaling(utbetaling: Utbetaling): string {
    return utbetaling.utbetalingsdato || utbetaling.forfallsdato || utbetaling.posteringsdato;
}
export function datoVisning(utbetaling: Utbetaling): string {
    const dato = formatterDato(getGjeldendeDatoForUtbetaling(utbetaling));
    if (utbetaling.utbetalingsdato) return dato;
    return `${dato} ${utbetaling.forfallsdato ? '(forfall)' : '(postering)'}`;
}
export function utbetalingDatoComparator(a: Utbetaling, b: Utbetaling) {
    return dayjs(getGjeldendeDatoForUtbetaling(b)).unix() - dayjs(getGjeldendeDatoForUtbetaling(a)).unix();
}
export function maanedOgAarForUtbetaling(utbetaling: Utbetaling) {
    const verbose = datoVerbose(getGjeldendeDatoForUtbetaling(utbetaling));
    return `${verbose.måned} ${verbose.år}`;
}

export const fargePaBelop = (belop: number) => {
    if (belop > 0) {
        return 'text-ax-text-success-subtle';
    } else if (belop < 0) {
        return 'text-ax-text-danger-subtle';
    } else {
        return '';
    }
};
