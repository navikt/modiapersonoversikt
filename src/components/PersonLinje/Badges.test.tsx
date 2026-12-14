import { render, screen } from '@testing-library/react';
import type { PersonData } from 'src/lib/types/modiapersonoversikt-api';
import { createPersonData } from 'src/test/createPersonData';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PersonBadges } from './Badges';

let person: PersonData;

vi.mock('src/lib/clients/modiapersonoversikt-api', () => ({
    usePersonData: () => ({ data: { person } })
}));

function fullmektig(gyldigFraOgMed: string, gyldigTilOgMed?: string | null): PersonData['fullmektige'][number] {
    return {
        ident: '00000000000',
        fullmakt: {
            fullmaktId: 'test-fullmakt',
            fullmaktsgiver: person.fnr,
            fullmektig: '00000000000',
            gyldigFraOgMed,
            gyldigTilOgMed,
            leserettigheter: [],
            skriverettigheter: [],
            endringslogg: []
        }
    };
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-15T12:00:00'));
    person = createPersonData();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('Fullmakt-badge', () => {
    it.each([
        ['2026-06-01', '2026-06-30'],
        ['2026-06-15', '2026-06-30'],
        ['2026-06-01', '2026-06-15'],
        ['2026-06-15', '2026-06-15'],
        ['2026-06-01', undefined],
        ['2026-06-01', null]
    ])('viser badge for aktiv fullmakt fra %s til %s', (fra, til) => {
        person.fullmektige = [fullmektig(fra, til)];

        render(<PersonBadges />);

        expect(screen.getByText('Fullmakt')).toBeVisible();
    });

    describe('Vergemålsetikett', () => {
        const verge = { historisk: false, vergesakstype: 'Voksen', omfang: 'Økonomiske forhold' };

        it('viser etiketten på siste gyldighetsdag og beholder aktive vergemål uten periode', () => {
            person.vergemal = [{ ...verge, gyldighetsPeriode: { gyldigTilOgMed: '2026-06-15' } }, verge];
            const { rerender } = render(<PersonBadges />);
            expect(screen.getByText('Vergemål')).toBeVisible();

            person.vergemal = person.vergemal.slice(0, 1);
            rerender(<PersonBadges />);
            expect(screen.getByText('Vergemål')).toBeVisible();

            person.vergemal = [verge];
            rerender(<PersonBadges />);
            expect(screen.getByText('Vergemål')).toBeVisible();
        });

        it('skjuler etiketten når alle vergemål er fremtidige eller utløpt', () => {
            person.vergemal = [
                { ...verge, gyldighetsPeriode: { gyldigFraOgMed: '2026-06-16' } },
                { ...verge, gyldighetsPeriode: { gyldigTilOgMed: '2026-06-14' } }
            ];
            person.historiskeVergemal = [{ ...verge, historisk: true }];

            render(<PersonBadges />);

            expect(screen.queryByText('Vergemål')).not.toBeInTheDocument();
        });
    });

    it.each([
        ['ingen', []],
        ['historiske', [['2026-06-01', '2026-06-14']]],
        ['fremtidige', [['2026-06-16']]],
        ['historiske og fremtidige', [['2026-06-01', '2026-06-14'], ['2026-06-16']]]
    ])('skjuler badge med %s fullmakter', (_, perioder) => {
        person.fullmektige = perioder.map(([fra, til]) => fullmektig(fra, til));

        render(<PersonBadges />);

        expect(screen.queryByText('Fullmakt')).not.toBeInTheDocument();
    });

    it('viser ett badge når minst én av flere fullmakter er aktiv', () => {
        person.fullmektige = [
            fullmektig('2026-06-01', '2026-06-14'),
            fullmektig('2026-06-16'),
            fullmektig('2026-06-01'),
            fullmektig('2026-06-15', '2026-06-30')
        ];

        render(<PersonBadges />);

        expect(screen.getAllByText('Fullmakt')).toHaveLength(1);
    });
});
