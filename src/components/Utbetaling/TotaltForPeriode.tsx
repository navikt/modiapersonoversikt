import { PrinterSmallIcon } from '@navikt/aksel-icons';
import { BodyShort, Button, Heading, HelpText, HStack, ReadMore, Table, VStack } from '@navikt/ds-react';
import { useState } from 'react';
import Card from 'src/components/Card';
import usePrinter from 'src/components/Print/usePrinter';
import { UtbetalingerPrint } from 'src/components/Utbetaling/UtbetalingerPrint';
import type { YtelseOppsummering } from 'src/components/Utbetaling/utils';
import {
    erUtbetalt,
    fargePaBelop,
    getAlleYtelseTyper,
    oppsummerUtbetalteYtelser,
    summertBruttobelopFraUtbetalinger,
    summertNettobelopFraUtbetalinger,
    summertSkattBelopFraUtbetalinger,
    summertTrekkBelopFraUtbetalinger,
    useFilterUtbetalinger
} from 'src/components/Utbetaling/utils';
import { formaterPeriode } from 'src/components/ytelser/utils';
import { formatterDato } from 'src/utils/date-utils';
import { formaterNOK } from 'src/utils/string-utils';

const YtelseOppsummeringTabell = ({ rader }: { rader: YtelseOppsummering[] }) => (
    <div className="overflow-x-auto print:overflow-visible">
        <Table size="small" aria-label="Oppsummering per ytelse" className="utbetalinger-oppsummering-tabell">
            <Table.Header>
                <Table.Row>
                    <Table.HeaderCell scope="col">Ytelse</Table.HeaderCell>
                    <Table.HeaderCell scope="col">
                        <HStack gap="space-4" align="center">
                            Periode
                            <span className="print-hide">
                                <HelpText title="Om perioden">
                                    Tidligste og seneste dato for utbetaling fra ytelsen. Det kan ha vært opphold i
                                    perioden.
                                </HelpText>
                            </span>
                        </HStack>
                    </Table.HeaderCell>
                    <Table.HeaderCell scope="col" align="right">
                        Brutto
                    </Table.HeaderCell>
                    <Table.HeaderCell scope="col" align="right">
                        Trekk
                    </Table.HeaderCell>
                    <Table.HeaderCell scope="col" align="right">
                        Utbetalt
                    </Table.HeaderCell>
                </Table.Row>
            </Table.Header>
            {rader.map((rad) => (
                <Table.Body key={`${rad.type}-${rad.aar}`} aria-label={`${rad.type} ${rad.aar ?? 'Ukjent år'}`}>
                    <Table.Row>
                        <Table.HeaderCell scope="row">
                            <BodyShort weight="semibold">
                                {rad.type} {rad.aar ?? 'Ukjent år'}
                            </BodyShort>
                        </Table.HeaderCell>
                        <Table.DataCell>
                            {rad.periode
                                ? `${formatterDato(rad.periode.fra)} - ${formatterDato(rad.periode.til)}`
                                : 'Periode ikke tilgjengelig'}
                        </Table.DataCell>
                        <Table.DataCell align="right">{formaterNOK(rad.brutto)}</Table.DataCell>
                        <Table.DataCell align="right">{formaterNOK(rad.trekk)}</Table.DataCell>
                        <Table.DataCell align="right">{formaterNOK(rad.netto)}</Table.DataCell>
                    </Table.Row>
                    {rad.komponenter.map((komponent) => (
                        <Table.Row key={komponent.type} shadeOnHover={false}>
                            <Table.HeaderCell scope="row">
                                <BodyShort size="small">{komponent.type}</BodyShort>
                            </Table.HeaderCell>
                            <Table.DataCell />
                            <Table.DataCell align="right">{formaterNOK(komponent.belop)}</Table.DataCell>
                            <Table.DataCell />
                            <Table.DataCell />
                        </Table.Row>
                    ))}
                    {rad.komponenter.length === 0 && (
                        <Table.Row shadeOnHover={false}>
                            <Table.DataCell colSpan={5}>
                                <BodyShort size="small">Komponentdetaljer ikke tilgjengelig</BodyShort>
                            </Table.DataCell>
                        </Table.Row>
                    )}
                </Table.Body>
            ))}
        </Table>
    </div>
);

export const TotaltForPeriode = () => {
    const { data } = useFilterUtbetalinger();
    const [medDetaljer, setMedDetaljer] = useState(false);
    const printer = usePrinter();
    const PrinterWrapper = printer.printerWrapper;
    const utbetalteUtbetalinger = data.utbetalinger.filter(erUtbetalt);
    const ytelserPerType = oppsummerUtbetalteYtelser(data.utbetalinger);
    const trekk =
        summertTrekkBelopFraUtbetalinger(utbetalteUtbetalinger) +
        summertSkattBelopFraUtbetalinger(utbetalteUtbetalinger);
    const periode = formaterPeriode({
        fra: data.periode?.startDato,
        til: data.periode?.sluttDato
    });

    return (
        <VStack>
            <Heading size="xsmall" level="3" spacing>
                Totalt utbetalt for valgt periode ({periode})
            </Heading>

            <VStack gap="space-8">
                <PrinterWrapper>
                    <BodyShort size="medium" className="print-only font-ax-bold">
                        Totalt utbetalt for periode: {periode}
                    </BodyShort>
                    <Card
                        className="bg-ax-bg-neutral-soft rounded-(--ax-radius-8) utbetalinger-tabell"
                        padding="space-16"
                    >
                        <VStack gap="space-16">
                            <HStack gap="space-24" justify="space-between">
                                <HStack
                                    gap="space-8"
                                    justify="space-between"
                                    flexGrow="1"
                                    className="utbetalinger-oppsummering"
                                >
                                    <VStack gap="space-8">
                                        <BodyShort weight="semibold">Ytelser</BodyShort>
                                        <BodyShort>
                                            {getAlleYtelseTyper(utbetalteUtbetalinger).join(', ')}
                                        </BodyShort>{' '}
                                    </VStack>
                                    <HStack justify="space-between" flexGrow="1">
                                        <VStack gap="space-8">
                                            <BodyShort weight="semibold">Brutto</BodyShort>
                                            <BodyShort>
                                                {formaterNOK(summertBruttobelopFraUtbetalinger(utbetalteUtbetalinger))}
                                            </BodyShort>
                                        </VStack>
                                        <VStack gap="space-8">
                                            <BodyShort weight="semibold">Trekk</BodyShort>
                                            <BodyShort className={fargePaBelop(trekk)}>{formaterNOK(trekk)}</BodyShort>
                                        </VStack>
                                        <VStack gap="space-8">
                                            <BodyShort weight="semibold">Utbetalt</BodyShort>
                                            <BodyShort
                                                className={fargePaBelop(
                                                    summertNettobelopFraUtbetalinger(utbetalteUtbetalinger)
                                                )}
                                            >
                                                {formaterNOK(summertNettobelopFraUtbetalinger(utbetalteUtbetalinger))}
                                            </BodyShort>
                                        </VStack>
                                    </HStack>
                                </HStack>
                            </HStack>
                            {utbetalteUtbetalinger.length === 0 && (
                                <BodyShort size="small">Ingen utbetalte poster for valgt periode.</BodyShort>
                            )}
                            {ytelserPerType.length > 0 && (
                                <>
                                    <div className="print-hide">
                                        <ReadMore header="Beløp per ytelse" size="small">
                                            <YtelseOppsummeringTabell rader={ytelserPerType} />
                                        </ReadMore>
                                    </div>
                                    <div className="print-only">
                                        <VStack gap="space-8">
                                            <BodyShort weight="semibold">Beløp per ytelse</BodyShort>
                                            <YtelseOppsummeringTabell rader={ytelserPerType} />
                                        </VStack>
                                    </div>
                                </>
                            )}
                        </VStack>
                    </Card>
                    {medDetaljer && (
                        <div className="print-only">
                            <UtbetalingerPrint utbetalinger={data.utbetalinger} />
                        </div>
                    )}
                </PrinterWrapper>
                <HStack gap="space-8">
                    <Button
                        size="small"
                        onClick={() => {
                            setMedDetaljer(false);
                            printer.triggerPrint();
                        }}
                        variant="tertiary"
                        icon={<PrinterSmallIcon aria-hidden />}
                    >
                        Skriv ut
                    </Button>
                    <Button
                        size="small"
                        onClick={() => {
                            setMedDetaljer(true);
                            printer.triggerPrint();
                        }}
                        variant="tertiary"
                        icon={<PrinterSmallIcon aria-hidden />}
                    >
                        Skriv ut med alle detaljer
                    </Button>
                </HStack>
            </VStack>
        </VStack>
    );
};
