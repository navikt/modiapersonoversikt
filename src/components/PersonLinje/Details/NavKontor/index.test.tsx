import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type SyfoVeileder, SyfoVeilederStatus } from 'src/generated/modiapersonoversikt-api';
import type { PersonData, Publikumsmottak } from 'src/lib/types/modiapersonoversikt-api';
import { createPersonData } from 'src/test/createPersonData';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import NavKontor from './index';

let person: PersonData;
let syfoVeileder: {
    data?: SyfoVeileder;
    isLoading: boolean;
    errorMessages: string[];
};
let harArbeidsveileder: boolean;

vi.mock('src/lib/clients/modiapersonoversikt-api', () => ({
    usePersonData: () => ({ data: { person, feilendeSystemer: [] } }),
    useArbeidsoppfolging: () => ({
        data: harArbeidsveileder ? { oppfolging: { veileder: { navn: 'Test Arbeidsveileder' } } } : null
    }),
    useSyfoVeileder: () => syfoVeileder,
    useBaseUrls: () => ({ data: { norg2Frontend: 'https://example.no' }, isLoading: false, error: null })
}));

const mottak = (adresse: string): Publikumsmottak => ({
    besoksadresse: { linje1: adresse },
    apningstider: [
        {
            ukedag: new Date().toLocaleDateString('nb-NO', { weekday: 'long' }),
            apningstid: '09:00 - 15:00'
        }
    ]
});

function mottakGrid(nummer: number): HTMLElement {
    const grid = screen.getByText(`Testgata ${nummer}`).closest('.aksel-hgrid');
    if (!(grid instanceof HTMLElement)) throw new Error(`Mangler grid for publikumsmottak ${nummer}`);
    return grid;
}

beforeEach(() => {
    harArbeidsveileder = true;
    syfoVeileder = {
        data: { navn: 'Test Syfoveileder', status: SyfoVeilederStatus.FUNNET },
        isLoading: false,
        errorMessages: []
    };
    person = createPersonData();
    person.geografiskTilknytning = '0301';
    person.navEnhet = {
        id: '0001',
        navn: 'Nav test',
        publikumsmottak: [mottak('Testgata 1')]
    };
});

describe('NavKontor', () => {
    it('viser begge veilederne ved siden av hverandre', () => {
        render(<NavKontor />);

        const grid = screen.getByText('Test Arbeidsveileder').closest('.aksel-hgrid');
        expect(grid).toContainElement(screen.getByText('Test Syfoveileder'));
        expect(screen.getByText('Veileder - sykefraværsoppfølging')).toBeVisible();
    });

    it('viser syfoveileder også uten arbeidsoppfølgingsveileder', () => {
        harArbeidsveileder = false;
        render(<NavKontor />);

        expect(screen.getByText('Test Syfoveileder')).toBeVisible();
        expect(screen.queryByText('Veileder - arbeidsoppfølging')).not.toBeInTheDocument();
    });

    it('viser at syfoveileder ikke er tildelt', () => {
        syfoVeileder.data = { status: SyfoVeilederStatus.IKKE_TILDELT };
        render(<NavKontor />);

        expect(screen.getByText('Ikke tildelt')).toBeVisible();
        expect(screen.getByText('Test Arbeidsveileder')).toBeVisible();
    });

    it('viser en lasteindikator uten å skjule arbeidsoppfølgingsveilederen', () => {
        syfoVeileder = { data: undefined, isLoading: true, errorMessages: [] };
        const { container } = render(<NavKontor />);

        expect(container.querySelector('.aksel-skeleton')).toBeInTheDocument();
        expect(screen.getByText('Test Arbeidsveileder')).toBeVisible();
        expect(screen.queryByText('Ikke tildelt')).not.toBeInTheDocument();
    });

    it.each([
        'Du har ikke tilgang til veileder for sykefraværsoppfølging',
        'Kunne ikke laste veileder for sykefraværsoppfølging'
    ])('viser feilmeldingen «%s» uten å skjule arbeidsoppfølgingsveilederen', (feilmelding) => {
        syfoVeileder = { data: undefined, isLoading: false, errorMessages: [feilmelding] };
        render(<NavKontor />);

        expect(screen.getByText(feilmelding)).toBeVisible();
        expect(screen.getByText('Test Arbeidsveileder')).toBeVisible();
        expect(screen.queryByText('Ikke tildelt')).not.toBeInTheDocument();
    });

    it('viser når veilederen er funnet, men navnet mangler', () => {
        syfoVeileder.data = { status: SyfoVeilederStatus.FUNNET, navn: null };
        render(<NavKontor />);

        expect(screen.getByText('Navn ikke tilgjengelig')).toBeVisible();
        expect(screen.queryByText('Ikke tildelt')).not.toBeInTheDocument();
    });

    it('viser kontornummer i parentes etter kontornavnet', () => {
        render(<NavKontor />);

        expect(screen.getByRole('heading', { level: 3, name: 'Nav test (0001)' })).toBeInTheDocument();
    });

    it('viser besøksadressen til første publikumsmottak', () => {
        render(<NavKontor />);

        expect(screen.getByText('Testgata 1')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Flere detaljer om kontoret' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Det finnes flere publikumsmottak' })).not.toBeInTheDocument();
    });

    it.each([0, 1])('viser ingen utvidelse med %i publikumsmottak', (antall) => {
        if (person.navEnhet) person.navEnhet.publikumsmottak = antall ? [mottak('Testgata 1')] : [];
        render(<NavKontor />);

        expect(screen.queryByRole('button', { name: 'Det finnes flere publikumsmottak' })).not.toBeInTheDocument();
        if (antall === 0) {
            expect(screen.getAllByText('Ikke tilgjengelig')).not.toHaveLength(0);
        }
    });

    it.each([2, 4])('viser alle %i publikumsmottak i riktig rekkefølge', async (antall) => {
        if (person.navEnhet) {
            person.navEnhet.publikumsmottak = Array.from({ length: antall }, (_, index) =>
                mottak(`Testgata ${index + 1}`)
            );
        }
        render(<NavKontor />);

        expect(screen.getByText('Testgata 1')).toBeVisible();
        const bruker = userEvent.setup();
        const readMore = screen.getByRole('button', { name: 'Det finnes flere publikumsmottak' });
        readMore.focus();
        await bruker.keyboard('{Enter}');
        expect(readMore).toHaveAttribute('aria-expanded', 'true');
        for (let nummer = 2; nummer <= antall; nummer++) {
            expect(screen.getByText(`Testgata ${nummer}`)).toBeVisible();
        }
        expect(screen.queryByRole('heading', { name: /^Publikumsmottak \d+$/ })).not.toBeInTheDocument();
        expect(screen.getAllByText('09:00 - 15:00')).toHaveLength(antall);
        for (let nummer = 2; nummer <= antall; nummer++) {
            const grid = mottakGrid(nummer);
            expect(grid).toHaveClass('aksel-hgrid');
            expect(grid.children).toHaveLength(2);
            expect(within(grid).getByText('Besøksadresse')).toBeInTheDocument();
            expect(within(grid).getByText('Åpent i dag')).toBeInTheDocument();
        }
        await bruker.keyboard('{Enter}');
        expect(readMore).toHaveAttribute('aria-expanded', 'false');
    });

    it('viser Stengt for et øvrig mottak uten åpningstid i dag', async () => {
        const andreMottak = mottak('Testgata 2');
        andreMottak.apningstider = [{ ukedag: 'ikke en ukedag', apningstid: '10:00 - 14:00' }];
        if (person.navEnhet) person.navEnhet.publikumsmottak.push(andreMottak);
        render(<NavKontor />);

        await userEvent.setup().click(screen.getByRole('button', { name: 'Det finnes flere publikumsmottak' }));
        expect(screen.getByText('Stengt')).toBeVisible();
        expect(screen.queryByText('10:00 - 14:00')).not.toBeInTheDocument();
    });

    it('viser Ikke tilgjengelig når et øvrig mottak mangler åpningstider', async () => {
        const andreMottak = mottak('Testgata 2');
        andreMottak.apningstider = [];
        if (person.navEnhet) person.navEnhet.publikumsmottak.push(andreMottak);
        render(<NavKontor />);

        await userEvent.setup().click(screen.getByRole('button', { name: 'Det finnes flere publikumsmottak' }));
        expect(within(mottakGrid(2)).getByText('Ikke tilgjengelig')).toBeVisible();
    });
});
