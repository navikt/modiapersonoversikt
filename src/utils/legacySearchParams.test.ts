import { defaultParseSearch } from '@tanstack/react-router';
import { indexSearchSchema } from 'src/routes';
import { dokumentSearchSchema } from 'src/routes/new/dokument';
import { describe, expect, it } from 'vitest';

const legacyParams = ['sokFnrCode', 'sokFnr', 'henvendelseId', 'oppgaveId', 'behandlingsId'];

describe('legacy search parameters', () => {
    it.each(legacyParams)('normalizes numeric %s from the router to a string', (parameter) => {
        const search = defaultParseSearch(`?${parameter}=12345678901`);

        expect(indexSearchSchema.parse(search)).toEqual({ [parameter]: '12345678901' });
    });

    it('preserves leading zeros and alphanumeric identifiers', () => {
        const search = defaultParseSearch('?sokFnr=01010100000&henvendelseId=dialog-1&oppgaveId=aremark-oppgave');

        expect(indexSearchSchema.parse(search)).toEqual({
            sokFnr: '01010100000',
            henvendelseId: 'dialog-1',
            oppgaveId: 'aremark-oppgave'
        });
    });

    it.each(['true', 'null', '%5B123%5D', '%7B%22id%22%3A123%7D'])(
        'rejects invalid value types parsed from %s',
        (value) => {
            const search = defaultParseSearch(`?sokFnr=${value}`);

            expect(indexSearchSchema.safeParse(search).success).toBe(false);
        }
    );
});

describe('dokumentlenker', () => {
    it.each([{}, { journalpost: undefined }])('bevarer manglende journalpost fra %j', (search) => {
        expect(dokumentSearchSchema.parse({ dokument: 'dokument-1', ...search })).toEqual({
            dokument: 'dokument-1',
            ...search
        });
    });
});
