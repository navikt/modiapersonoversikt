import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createStore, Provider } from 'jotai';
import { FetchError } from 'src/api/api';
import useDeaktiverGammelModia from 'src/components/featureToggle/useDeaktiverGammelModia';
import useFeatureToggle from 'src/components/featureToggle/useFeatureToggle';
import { vi } from 'vitest';
import { NyModiaPortal } from './NyModiaPortal';

vi.mock('src/components/featureToggle/useDeaktiverGammelModia', () => ({ default: vi.fn() }));
vi.mock('src/components/featureToggle/useFeatureToggle', () => ({ default: vi.fn() }));

let host: HTMLElement;
let container: HTMLElement;

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useFeatureToggle).mockReturnValue({ pending: false, isOn: false });
    vi.mocked(useDeaktiverGammelModia).mockReturnValue({ status: 'success', isOn: false });
    host = document.createElement('internarbeidsflate-decorator');
    container = document.createElement('div');
    container.id = 'dropdown-container';
    host.attachShadow({ mode: 'open' }).append(container);
    document.body.append(host);
});

afterEach(() => {
    cleanup();
    host.remove();
});

function visPortal() {
    return render(
        <Provider store={createStore()}>
            <NyModiaPortal />
        </Provider>
    );
}

it.each([
    { status: 'success', isOn: true },
    { status: 'error', isOn: true, error: new FetchError(new Response(null, { status: 500 })) }
] as const)('viser låst versjonsvalg og veiledning ved $status selv uten NyModiaKnapp', async (state) => {
    vi.mocked(useDeaktiverGammelModia).mockReturnValue(state);
    if (state.status === 'error') {
        vi.mocked(useFeatureToggle).mockReturnValue({ pending: true });
    }
    visPortal();

    await userEvent.setup().click(within(container).getByRole('button', { name: 'Åpne handlinger for ny Modia' }));

    expect(await screen.findByRole('menuitem', { name: 'Ny Modia' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('menuitem', { name: 'Introduksjon' })).toBeVisible();
    expect(screen.getByRole('menuitem', { name: 'Brukerveiledning' })).toBeVisible();
});

it('skjuler portalen når begge flaggene er av', () => {
    visPortal();

    expect(within(container).queryByRole('button')).not.toBeInTheDocument();
});

it('skjuler portalen mens flaggene lastes', () => {
    vi.mocked(useDeaktiverGammelModia).mockReturnValue({ status: 'pending' });
    vi.mocked(useFeatureToggle).mockReturnValue({ pending: true });
    visPortal();

    expect(within(container).queryByRole('button')).not.toBeInTheDocument();
});

it('beholder portalen når NyModiaKnapp er på', () => {
    vi.mocked(useFeatureToggle).mockReturnValue({ pending: false, isOn: true });
    visPortal();

    expect(within(container).getByRole('button', { name: 'Åpne handlinger for ny Modia' })).toBeVisible();
});
