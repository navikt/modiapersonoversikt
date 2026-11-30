import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';

const legacySearchParam = z.union([z.string(), z.number()]).transform(String).optional();

export const indexSearchSchema = z.object({
    sokFnrCode: legacySearchParam,
    sokFnr: legacySearchParam,
    henvendelseId: legacySearchParam,
    oppgaveId: legacySearchParam,
    behandlingsId: legacySearchParam
});

export const Route = createFileRoute('/')({
    validateSearch: indexSearchSchema
});
