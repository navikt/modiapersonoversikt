import { PrinterSmallIcon } from '@navikt/aksel-icons';
import { Button, Table } from '@navikt/ds-react';
import usePrinter from 'src/components/Print/usePrinter';
import { UtbetalingDetail } from 'src/components/Utbetaling/Detail';
import { datoVisning, formaterNOK, getAlleYtelseTyper, getUtbetalingId } from 'src/components/Utbetaling/utils';
import type { Utbetaling } from 'src/generated/modiapersonoversikt-api';
import { useOppslagsloggkandidat, useRegistrerOppslag } from 'src/lib/oppslagslogg/OppslagsloggPilot';
import { trackVisDetaljvisning } from 'src/utils/analytics';

const getUtbetalingsDetaljer = (utbetaling: Utbetaling) => {
    return getAlleYtelseTyper([utbetaling]).join(', ');
};

const UtbetalingRad = ({ utbetaling }: { utbetaling: Utbetaling }) => {
    const printer = usePrinter();
    const PrinterWrapper = printer.printerWrapper;
    const registrer = useRegistrerOppslag();

    return (
        <Table.ExpandableRow
            key={getUtbetalingId(utbetaling)}
            contentGutter="none"
            expandOnRowClick
            onOpenChange={(isOpen) => {
                if (isOpen) {
                    registrer?.('UTBETALING', [getUtbetalingId(utbetaling)]);
                    trackVisDetaljvisning('utbetalinger', 'åpnet enkel utbetaling');
                } else {
                    trackVisDetaljvisning('utbetalinger', 'lukket enkel utbetaling');
                }
            }}
            content={
                <PrinterWrapper>
                    <UtbetalingDetail utbetaling={utbetaling} />
                </PrinterWrapper>
            }
        >
            <Table.HeaderCell scope="row">{formaterNOK(utbetaling.nettobelop)}</Table.HeaderCell>
            <Table.DataCell>{getUtbetalingsDetaljer(utbetaling)}</Table.DataCell>
            <Table.DataCell>{utbetaling.utbetaltTil}</Table.DataCell>
            <Table.DataCell>{utbetaling.status}</Table.DataCell>
            <Table.DataCell>{datoVisning(utbetaling)}</Table.DataCell>
            <Table.DataCell align="right">
                <Button
                    size="small"
                    onClick={() => {
                        printer.triggerPrint();
                    }}
                    variant="tertiary"
                    icon={<PrinterSmallIcon title="Skriv ut utbetalingsdetaljer" />}
                />
            </Table.DataCell>
        </Table.ExpandableRow>
    );
};

export const UtbetalingerTabell = ({ utbetalinger, vises }: { utbetalinger: Utbetaling[]; vises: boolean }) => {
    useOppslagsloggkandidat(
        'UTBETALINGER',
        vises ? utbetalinger.map((utbetaling) => `rad:${getUtbetalingId(utbetaling)}`) : []
    );
    return (
        <Table>
            <Table.Header>
                <Table.Row>
                    <Table.HeaderCell scope="col">
                        <span className="sr-only">Utvid</span>
                    </Table.HeaderCell>
                    <Table.HeaderCell scope="col">Beløp</Table.HeaderCell>
                    <Table.HeaderCell scope="col">Tema</Table.HeaderCell>
                    <Table.HeaderCell scope="col">Mottaker</Table.HeaderCell>
                    <Table.HeaderCell scope="col">Status</Table.HeaderCell>
                    <Table.HeaderCell scope="col">Dato</Table.HeaderCell>
                    <Table.HeaderCell scope="col">
                        <span className="sr-only">Skriv ut utbetaling</span>
                    </Table.HeaderCell>
                </Table.Row>
            </Table.Header>
            {utbetalinger.map((utbetaling) => (
                <UtbetalingRad key={getUtbetalingId(utbetaling)} utbetaling={utbetaling} />
            ))}
        </Table>
    );
};
