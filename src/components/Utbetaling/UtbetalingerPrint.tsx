import { BodyShort, Heading } from '@navikt/ds-react';
import { UtbetalingDetail } from 'src/components/Utbetaling/Detail';
import { datoVisning, getUtbetalingId, utbetalingDatoComparator } from 'src/components/Utbetaling/utils';
import type { Utbetaling } from 'src/generated/modiapersonoversikt-api';

export const UtbetalingerPrint = ({ utbetalinger }: { utbetalinger: Utbetaling[] }) =>
    utbetalinger.toSorted(utbetalingDatoComparator).map((utbetaling, index) => (
        <section
            // biome-ignore lint/suspicious/noArrayIndexKey: Utskriftsseksjonene er statiske og postene mangler en unik ID.
            key={`${getUtbetalingId(utbetaling)}-${index}`}
            aria-label={`Utbetaling ${index + 1}: ${datoVisning(utbetaling)}`}
            className="utbetalinger-detaljutskrift"
        >
            <Heading level="3" size="small">
                Utbetaling {datoVisning(utbetaling)}
            </Heading>
            <BodyShort>Mottaker: {utbetaling.utbetaltTil}</BodyShort>
            <BodyShort>Status: {utbetaling.status}</BodyShort>
            <UtbetalingDetail utbetaling={utbetaling} />
        </section>
    ));
