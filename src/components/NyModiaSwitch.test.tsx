import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createStore, Provider } from 'jotai';
import { createRef } from 'react';
import { nyModiaAtom } from 'src/components/NyModia';
import { trackToggleNyModia } from 'src/utils/analytics';
import { FeatureToggles } from './featureToggle/toggleIDs';
import useFeatureToggle from './featureToggle/useFeatureToggle';
import { NyModiaSwitch } from './NyModiaSwitch';

vi.mock('src/components/NyModia', async () => {
    const { atom } = await import('jotai');
    return { nyModiaAtom: atom(false) };
});
vi.mock('src/utils/analytics', () => ({ trackToggleNyModia: vi.fn() }));
vi.mock('./featureToggle/useFeatureToggle', () => ({ default: vi.fn() }));

function mockToggles(deaktivert: boolean, synlig = true) {
    vi.mocked(useFeatureToggle).mockImplementation((toggle) => ({
        pending: false,
        isOn: toggle === FeatureToggles.DeaktiverGammelModia ? deaktivert : synlig
    }));
}

beforeEach(() => {
    vi.clearAllMocks();
});

test('hindrer bytte tilbake til gamle Modia når flagget er på', async () => {
    mockToggles(true);
    const store = createStore();
    store.set(nyModiaAtom, true);
    const ref = createRef<HTMLDivElement>();
    const user = userEvent.setup();
    render(
        <Provider store={store}>
            <NyModiaSwitch ref={ref} />
        </Provider>
    );

    const bryter = screen.getByRole('checkbox', { name: 'Ny Modia' });
    expect(bryter).toBeDisabled();
    expect(bryter).toBeChecked();
    await user.click(bryter);
    act(() => ref.current?.focus());
    expect(screen.getByRole('menuitem', { name: 'Ny Modia' })).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Gamle Modia er faset ut.');
    await user.keyboard('{Enter} ');

    expect(store.get(nyModiaAtom)).toBe(true);
    expect(trackToggleNyModia).not.toHaveBeenCalled();
});

test('viser utfasingsteksten ved hover på deaktivert versjonsvalg', async () => {
    mockToggles(true);
    const store = createStore();
    store.set(nyModiaAtom, true);
    render(
        <Provider store={store}>
            <NyModiaSwitch />
        </Provider>
    );
    const user = userEvent.setup();

    await user.hover(screen.getByRole('menuitem', { name: 'Ny Modia' }));

    expect(await screen.findByRole('tooltip')).toHaveTextContent('Gamle Modia er faset ut.');
});

test.each(['klikk', 'tastatur'])(
    'tillater bytte fra gamle til nye Modia med %s når flagget er på',
    async (handling) => {
        mockToggles(true);
        const store = createStore();
        store.set(nyModiaAtom, false);
        const user = userEvent.setup();
        render(
            <Provider store={store}>
                <NyModiaSwitch />
            </Provider>
        );

        const bryter = screen.getByRole('checkbox', { name: 'Ny Modia' });
        expect(bryter).toBeEnabled();
        expect(bryter).not.toBeChecked();
        await user.hover(screen.getByRole('menuitem', { name: 'Ny Modia' }));
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

        if (handling === 'klikk') {
            await user.click(bryter);
        } else {
            await user.tab();
            await user.keyboard(' ');
        }

        await waitFor(() => expect(store.get(nyModiaAtom)).toBe(true));
        const deaktivertBryter = screen.getByRole('checkbox', { name: 'Ny Modia' });
        expect(deaktivertBryter).toBeChecked();
        expect(deaktivertBryter).toBeDisabled();
        expect(trackToggleNyModia).toHaveBeenCalledExactlyOnceWith(true);

        await user.click(deaktivertBryter);
        act(() => screen.getByRole('menuitem', { name: 'Ny Modia' }).focus());
        await user.keyboard('{Enter} ');

        expect(store.get(nyModiaAtom)).toBe(true);
        expect(trackToggleNyModia).toHaveBeenCalledExactlyOnceWith(true);
    }
);

test.each(['klikk', 'tastatur'])('bytter fortsatt versjon med %s når flagget er av', async (handling) => {
    mockToggles(false);
    const store = createStore();
    store.set(nyModiaAtom, true);
    const user = userEvent.setup();
    render(
        <Provider store={store}>
            <NyModiaSwitch />
        </Provider>
    );

    expect(screen.getByRole('checkbox', { name: 'Ny Modia' })).toBeEnabled();
    if (handling === 'klikk') {
        await user.click(screen.getByRole('checkbox', { name: 'Ny Modia' }));
    } else {
        await user.tab();
        await user.keyboard(' ');
    }

    await waitFor(() => expect(store.get(nyModiaAtom)).toBe(false));
    expect(trackToggleNyModia).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
});

test('avbryter et ventende bytte når deaktiveringsflagget slås på', () => {
    mockToggles(false);
    vi.useFakeTimers();
    try {
        const store = createStore();
        store.set(nyModiaAtom, true);
        const view = (
            <Provider store={store}>
                <NyModiaSwitch />
            </Provider>
        );
        const { rerender } = render(view);
        fireEvent.click(screen.getByRole('checkbox', { name: 'Ny Modia' }));

        mockToggles(true);
        rerender(
            <Provider store={store}>
                <NyModiaSwitch />
            </Provider>
        );
        act(() => vi.advanceTimersByTime(200));

        expect(store.get(nyModiaAtom)).toBe(true);
        expect(screen.getByRole('checkbox', { name: 'Ny Modia' })).toBeChecked();
        expect(trackToggleNyModia).not.toHaveBeenCalled();
    } finally {
        vi.useRealTimers();
    }
});

test('beholder skjult versjonsvalg når NyModiaKnapp er av', () => {
    mockToggles(true, false);
    render(<NyModiaSwitch />);

    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
});
