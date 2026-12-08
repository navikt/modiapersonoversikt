import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createStore, Provider } from 'jotai';
import type { Tekster } from 'src/lib/types/skrivestotte';
import StandardTekstModal from './StandardTeksterModal';

vi.hoisted(() => vi.resetModules());

const { tekster } = vi.hoisted((): { tekster: Tekster } => ({
    tekster: {
        flerspraklig: {
            id: 'flerspraklig',
            overskrift: 'Flerspråklig tekst',
            tags: [],
            innhold: { nb_NO: 'Teksten på bokmål.', en_US: 'The English text.' },
            vekttall: 1
        },
        bokmal: {
            id: 'bokmal',
            overskrift: 'Bokmålstekst',
            tags: [],
            innhold: { nb_NO: 'Denne teksten finnes bare på bokmål.' },
            vekttall: 1
        },
        omvendtSprakrekkefolge: {
            id: 'omvendt-sprakrekkefolge',
            overskrift: 'En annen flerspråklig tekst',
            tags: [],
            innhold: { en_US: 'Another English text.', nb_NO: 'En annen tekst på bokmål.' },
            vekttall: 1
        },
        nynorsk: {
            id: 'nynorsk',
            overskrift: 'Nynorsktekst',
            tags: [],
            innhold: { nn_NO: 'Denne teksten finst berre på nynorsk.' },
            vekttall: 1
        }
    }
}));

vi.mock('src/lib/clients/skrivestotte', () => ({ useStandardTekster: () => ({ data: tekster }) }));
vi.mock('src/rest/resources/skrivestotteResource', () => ({
    default: { useFetch: () => ({ data: tekster }) }
}));
vi.mock('src/components/melding/autocompleteUtils', () => ({ useAutoFullforData: () => undefined }));
vi.mock('src/lib/state/dialog', () => ({ useDisableDialog: () => false }));
vi.mock('src/utils/logger/frontendLogger', () => ({ loggEvent: vi.fn() }));
vi.mock('src/utils/analytics', () => ({
    trackGenereltUmamiEvent: vi.fn(),
    trackingEvents: { brukStandardtekst: 'brukStandardtekst' }
}));

beforeEach(() => {
    vi.useRealTimers();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (this: HTMLDialogElement) {
        this.open = true;
    });
    vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (this: HTMLDialogElement) {
        this.open = false;
        this.dispatchEvent(new Event('close'));
    });
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

function renderModal() {
    const user = userEvent.setup();
    const submitTekst = vi.fn();
    render(
        <Provider store={createStore()}>
            <StandardTekstModal submitTekst={submitTekst} />
        </Provider>
    );
    return { user, submitTekst };
}

test('viser bokmålstekster etter bruk av engelsk tekst og gjenåpning av modalen', async () => {
    const { user, submitTekst } = renderModal();
    await user.click(screen.getByRole('button', { name: 'Vis standardtekster' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Språk' }), 'en_US');
    await user.click(screen.getByRole('button', { name: 'Velg tekst' }));
    expect(submitTekst).toHaveBeenLastCalledWith('The English text.');

    await user.click(screen.getByRole('button', { name: 'Vis standardtekster' }));
    await user.click(screen.getByRole('radio', { name: 'Bokmålstekst' }));

    expect(screen.getByText('Denne teksten finnes bare på bokmål.')).toBeVisible();
    expect(screen.queryByRole('combobox', { name: 'Språk' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Velg tekst' }));
    expect(submitTekst).toHaveBeenLastCalledWith('Denne teksten finnes bare på bokmål.');
});

test.each(['klikk', 'søk', 'piltast'])('velger bokmål ved tekstbytte med %s etter engelskvalg', async (handling) => {
    const { user } = renderModal();
    await user.click(screen.getByRole('button', { name: 'Vis standardtekster' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Språk' }), 'en_US');

    if (handling === 'klikk') {
        await user.click(screen.getByRole('radio', { name: 'Bokmålstekst' }));
    } else if (handling === 'søk') {
        await user.type(screen.getByRole('searchbox'), 'Bokmålstekst');
    } else {
        await user.click(screen.getByRole('searchbox'));
        await user.keyboard('{ArrowDown}');
    }

    await waitFor(() => expect(screen.getByText('Denne teksten finnes bare på bokmål.')).toBeVisible());
    expect(screen.getByRole('button', { name: 'Velg tekst' })).toBeVisible();
});

test('beholder støttet språk og synkroniserer språkvelgeren etter tilbakefall til bokmål', async () => {
    const { user } = renderModal();
    await user.click(screen.getByRole('button', { name: 'Vis standardtekster' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Språk' }), 'en_US');
    await user.click(screen.getByRole('radio', { name: 'En annen flerspråklig tekst' }));
    expect(screen.getByText('Another English text.')).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Språk' })).toHaveValue('en_US');

    await user.click(screen.getByRole('radio', { name: 'Bokmålstekst' }));
    await user.click(screen.getByRole('radio', { name: 'En annen flerspråklig tekst' }));
    expect(screen.getByText('En annen tekst på bokmål.')).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Språk' })).toHaveValue('nb_NO');
});

test('velger et tilgjengelig språk når teksten verken støtter engelsk eller bokmål', async () => {
    const { user, submitTekst } = renderModal();
    await user.click(screen.getByRole('button', { name: 'Vis standardtekster' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Språk' }), 'en_US');
    await user.click(screen.getByRole('radio', { name: 'Nynorsktekst' }));

    expect(screen.getByText('Denne teksten finst berre på nynorsk.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Velg tekst' }));
    expect(submitTekst).toHaveBeenCalledWith('Denne teksten finst berre på nynorsk.');
});

test.each(['tekstlisten', 'søkefeltet'])('bruker gjeldende språk ved Enter i %s', async (sted) => {
    const { user, submitTekst } = renderModal();
    await user.click(screen.getByRole('button', { name: 'Vis standardtekster' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Språk' }), 'en_US');
    await user.click(
        sted === 'tekstlisten'
            ? screen.getByRole('radio', { name: 'Flerspråklig tekst' })
            : screen.getByRole('searchbox')
    );
    await user.keyboard('{Enter}');

    expect(submitTekst).toHaveBeenCalledWith('The English text.');
});

test('setter inn teksten selv om statistikkallet blir avvist', async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError('Failed to fetch'));
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { user, submitTekst } = renderModal();
    await user.click(screen.getByRole('button', { name: 'Vis standardtekster' }));
    await user.click(screen.getByRole('button', { name: 'Velg tekst' }));

    expect(submitTekst).toHaveBeenCalledWith('Teksten på bokmål.');
    await waitFor(() => expect(warning).toHaveBeenCalledWith('Kunne ikke registrere bruk av standardtekst.'));
});
