import { CheckmarkCircleIcon, ExclamationmarkTriangleIcon } from '@navikt/aksel-icons';
import { Alert, HStack, Pagination, Skeleton, type SortState, Table, Tag, VStack } from '@navikt/ds-react';
import { useState } from 'react';
import { AntallTreff } from 'src/components/AntallTreff';
import { VarselDetail } from 'src/components/varsler/Details';
import { VarslerPrint } from 'src/components/varsler/VarslerPrint';
import { useOppslagsloggkandidat, useRegistrerOppslag } from 'src/lib/oppslagslogg/OppslagsloggPilot';
import { trackVisDetaljvisning } from 'src/utils/analytics';
import { ENDASH, emptyReplacement, formaterDato } from 'src/utils/string-utils';
import { useFilterVarsler, type VarselData } from './utils';

const Status = ({ varsel }: { varsel: VarselData }) => {
    if (varsel.harFeiledeVarsler) {
        return (
            <Tag
                data-color="danger"
                title="Varsling feilet"
                variant="moderate"
                size="small"
                icon={<ExclamationmarkTriangleIcon aria-hidden />}
            >
                Feilet
            </Tag>
        );
    }
    return (
        <Tag
            data-color="success"
            title="Varsling vellykket"
            variant="moderate"
            size="small"
            icon={<CheckmarkCircleIcon aria-hidden />}
        >
            Vellykket
        </Tag>
    );
};

export const VarslerListe = () => {
    const { varsler, isLoading, isError } = useFilterVarsler();
    const [page, setPage] = useState(1);
    const [sort, setSort] = useState<SortState | undefined>({ orderBy: 'varslingstidspunkt', direction: 'descending' });
    const registrer = useRegistrerOppslag();

    const rowsPerPage = 50;

    const handleSort = (sortKey: string) => {
        setSort((prevSort) =>
            prevSort?.orderBy === sortKey && prevSort.direction === 'ascending'
                ? { orderBy: sortKey, direction: 'descending' }
                : { orderBy: sortKey, direction: 'ascending' }
        );
    };

    type StringKeyOf<T> = Extract<keyof T, string>;

    function isKeyOf<T extends object>(key: string, obj: T): key is StringKeyOf<T> {
        return key in obj;
    }

    function comparator<T>(a: T, b: T, orderBy: keyof T): number {
        if (b[orderBy] == null || b[orderBy] < a[orderBy]) {
            return -1;
        }
        if (b[orderBy] > a[orderBy]) {
            return 1;
        }
        return 0;
    }

    const sortedData = varsler.slice().sort((a, b) => {
        if (!sort) return 0;
        if (!isKeyOf(sort.orderBy, a)) return 0;
        return sort.direction === 'ascending' ? comparator(b, a, sort.orderBy) : comparator(a, b, sort.orderBy);
    });

    const paginatedData = sortedData.slice((page - 1) * rowsPerPage, page * rowsPerPage);
    useOppslagsloggkandidat('VARSLER', !isError && !isLoading ? paginatedData.map((varsel) => varsel.eventId) : []);

    if (isError) return;

    if (isLoading) return <Skeleton variant="rounded" height={166} />;

    if (varsler.length === 0) {
        return <Alert variant="info">Brukeren har ingen varsler.</Alert>;
    }

    return (
        <VStack gap="space-16">
            <HStack justify="space-between" align="center">
                <AntallTreff antall={varsler.length} entall="varsel" flertall="varsler" isLoading={isLoading} />
                <VarslerPrint alleVarsler={sortedData} gjeldendeSide={paginatedData} />
            </HStack>
            <Table sort={sort} onSortChange={handleSort} size="medium">
                <Table.Header>
                    <Table.Row>
                        <Table.HeaderCell scope="col">
                            <span className="sr-only">Utvid</span>
                        </Table.HeaderCell>
                        <Table.ColumnHeader sortKey="tittel" sortable scope="col">
                            Varsel
                        </Table.ColumnHeader>
                        <Table.ColumnHeader sortKey="varslingstidspunkt" sortable scope="col">
                            Sendt
                        </Table.ColumnHeader>
                        <Table.ColumnHeader sortKey="revarslingstidspunkt" sortable scope="col">
                            Revarslet
                        </Table.ColumnHeader>
                        <Table.ColumnHeader sortKey="aktiv" sortable scope="col">
                            Ferdigstilt?
                        </Table.ColumnHeader>
                        <Table.HeaderCell scope="col">Kanaler</Table.HeaderCell>
                        <Table.HeaderCell scope="col">Status</Table.HeaderCell>
                    </Table.Row>
                </Table.Header>
                <Table.Body>
                    {paginatedData.map((varsel, index) => {
                        return (
                            <Table.ExpandableRow
                                contentGutter="none"
                                shadeOnHover={true}
                                expandOnRowClick
                                key={`${index}-${varsel.tittel}`}
                                content={<VarselDetail valgtVarsel={varsel} />}
                                onOpenChange={(isOpen) => {
                                    if (isOpen) {
                                        registrer?.('VARSEL', [varsel.eventId]);
                                        trackVisDetaljvisning('varslinger', 'åpnet varselexpandable');
                                    }
                                }}
                            >
                                <Table.DataCell>{varsel.tittel}</Table.DataCell>
                                <Table.DataCell>{formaterDato(varsel.varslingstidspunkt)}</Table.DataCell>
                                <Table.DataCell>
                                    {varsel.revarslingstidspunkt ? formaterDato(varsel.revarslingstidspunkt) : ENDASH}
                                </Table.DataCell>
                                <Table.DataCell>{varsel.aktiv ? 'Nei' : 'Ja'}</Table.DataCell>
                                <Table.DataCell>{emptyReplacement(varsel.kanaler?.join(', '), ENDASH)}</Table.DataCell>
                                <Table.DataCell>
                                    <Status varsel={varsel} />
                                </Table.DataCell>
                            </Table.ExpandableRow>
                        );
                    })}
                </Table.Body>
            </Table>
            {sortedData.length > rowsPerPage && (
                <Pagination
                    page={page}
                    onPageChange={setPage}
                    count={Math.ceil(sortedData.length / rowsPerPage)}
                    size="small"
                />
            )}
        </VStack>
    );
};
