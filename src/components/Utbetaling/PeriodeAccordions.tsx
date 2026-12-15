import { ChevronDownDoubleIcon, ChevronUpDoubleIcon } from '@navikt/aksel-icons';
import { Accordion, Button, Heading, HStack, InlineMessage, VStack } from '@navikt/ds-react';
import { useMemo, useState } from 'react';
import { UtbetalingerTabell } from 'src/components/Utbetaling/UtbetalingerTabell';
import {
    formaterNOK,
    maanedOgAarForUtbetaling,
    summertNettobelopFraUtbetalinger,
    useFilterUtbetalinger,
    utbetalingDatoComparator
} from 'src/components/Utbetaling/utils';
import type { Utbetaling } from 'src/generated/modiapersonoversikt-api';
import { trackVisDetaljvisning } from 'src/utils/analytics';
import { type GroupedArray, groupArray } from 'src/utils/groupArray';

interface UtbetalingMedPeriode {
    category: string;
    array: Utbetaling[];
}

const AarAccordion = ({
    aar,
    isFirstYear
}: {
    aar: GroupedArray<UtbetalingMedPeriode>[number];
    isFirstYear: boolean;
}) => {
    const [openItems, setOpenItems] = useState<Set<string>>(
        isFirstYear && aar.array[0] ? new Set([aar.array[0].category]) : new Set()
    );

    const isClosed = useMemo(() => aar.array.some((p) => !openItems.has(p.category)), [openItems, aar.array]);

    const toggleItem = (category: string, isOpen: boolean) => {
        trackVisDetaljvisning('utbetalinger', isOpen ? 'åpnet periode' : 'lukket periode');
        setOpenItems((prev) => {
            const next = new Set(prev);
            if (isOpen) {
                next.add(category);
            } else {
                next.delete(category);
            }
            return next;
        });
    };
    const toggleAllePerioder = () => {
        if (isClosed) {
            trackVisDetaljvisning('utbetalinger', 'åpne alle perioder i et år');
            setOpenItems(new Set(aar.array.map((p) => p.category)));
        } else {
            trackVisDetaljvisning('utbetalinger', 'lukk alle perioder i et år');
            setOpenItems(new Set());
        }
    };

    return (
        <VStack key={aar.category}>
            <HStack justify="space-between" align="start">
                <Heading size="xsmall" level="3" spacing>
                    {aar.category}
                </Heading>
                <Button
                    size="xsmall"
                    variant="tertiary"
                    icon={isClosed ? <ChevronDownDoubleIcon aria-hidden /> : <ChevronUpDoubleIcon aria-hidden />}
                    onClick={toggleAllePerioder}
                >
                    {isClosed ? 'Åpne alle' : 'Lukk alle'}
                </Button>
            </HStack>
            <Accordion>
                {aar.array.map((periode) => (
                    <Accordion.Item
                        key={periode.category}
                        open={openItems.has(periode.category)}
                        onOpenChange={(isOpen) => toggleItem(periode.category, isOpen)}
                    >
                        <Accordion.Header>{periode.category}</Accordion.Header>
                        <Accordion.Content className="overflow-x-auto">
                            <VStack gap="space-16">
                                <UtbetalingerTabell
                                    utbetalinger={periode.array}
                                    vises={openItems.has(periode.category)}
                                />
                                <InlineMessage
                                    size="small"
                                    className="px-2"
                                    status={summertNettobelopFraUtbetalinger(periode.array) >= 0 ? 'success' : 'error'}
                                >
                                    Totalt for {periode.category}:{' '}
                                    {formaterNOK(summertNettobelopFraUtbetalinger(periode.array))}
                                </InlineMessage>
                            </VStack>
                        </Accordion.Content>
                    </Accordion.Item>
                ))}
            </Accordion>
        </VStack>
    );
};

export const PeriodeAccordions = () => {
    const { data } = useFilterUtbetalinger();

    const utbetalingerGruppertPaaMaaned: GroupedArray<Utbetaling> = groupArray(
        data.utbetalinger.sort(utbetalingDatoComparator),
        maanedOgAarForUtbetaling
    );

    const utbetalingerGruppertPaAar = groupArray(
        utbetalingerGruppertPaaMaaned,
        (gruppe) => gruppe.category.split(' ')[1]
    );

    return utbetalingerGruppertPaAar.map((aar, i) => (
        <AarAccordion key={aar.category} aar={aar} isFirstYear={i === 0} />
    ));
};
