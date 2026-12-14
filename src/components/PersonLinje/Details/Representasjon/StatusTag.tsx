import { Tag } from '@navikt/ds-react';
import type { Representasjonsstatus } from '../../representasjonsstatus';

const farge = { Aktiv: 'success', Fremtidig: 'neutral', Utgått: 'danger' } as const;

export function StatusTag({ status }: { status: Representasjonsstatus }) {
    return (
        <Tag variant="moderate" size="xsmall" data-color={farge[status]}>
            {status}
        </Tag>
    );
}
