import { Box, InlineMessage, VStack } from '@navikt/ds-react';
import { PeriodeAccordions } from 'src/components/Utbetaling/PeriodeAccordions';
import { TotaltForPeriode } from 'src/components/Utbetaling/TotaltForPeriode';
import { getUtbetalingId, useFilterUtbetalinger } from 'src/components/Utbetaling/utils';
import { useOppslagsloggkandidat } from 'src/lib/oppslagslogg/OppslagsloggPilot';

export const Utbetalinger = () => {
    const { data, isError } = useFilterUtbetalinger();
    useOppslagsloggkandidat(
        'UTBETALINGER',
        !isError ? data.utbetalinger.map((utbetaling) => `sum:${getUtbetalingId(utbetaling)}`) : []
    );

    if (data.utbetalinger.length === 0) {
        return (
            <Box paddingBlock="space-16">
                <InlineMessage status="info" aria-live="polite">
                    Ingen resultat
                </InlineMessage>
            </Box>
        );
    }
    return (
        <VStack gap="space-32">
            <TotaltForPeriode />
            <PeriodeAccordions />
        </VStack>
    );
};
