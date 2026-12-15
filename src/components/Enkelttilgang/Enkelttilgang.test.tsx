import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Enkelttilgang } from '.';
import { AvslattTilgang } from './AvslattTilgang';
import { hentEnkelttilgangStatus, sendEnkelttilgang } from './api';
import * as skjemaModul from './lastSkjema';
import type { Innsending, Suksesshandling } from './types';

vi.mock('./api', () => ({
    hentEnkelttilgangStatus: vi.fn(),
    sendEnkelttilgang: vi.fn()
}));

class SkjemaStub extends HTMLElement {
    open = false;
    brukerId = '';
    onSubmit?: Innsending;
    suksesshandling?: Suksesshandling;

    disconnectedCallback() {
        this.brukerId = '';
    }
}

customElements.define('midlertidig-tilgang-skjema', SkjemaStub);

beforeEach(() => {
    vi.spyOn(skjemaModul, 'lastSkjema').mockResolvedValue(true);
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
});

it('kobler properties, markerer tilgangsbeslutning som utdatert uten refetch og fjerner lyttere ved personbytte', async () => {
    vi.mocked(hentEnkelttilgangStatus).mockResolvedValue(true);
    const reload = vi.spyOn(window.location, 'reload').mockImplementation(() => {});
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const tilgangKey = ['post', '/rest/tilgang', { body: { fnr: '00000000001' } }];
    const gammelTilgangKey = ['tilgangskontroll', '00000000001'];
    client.setQueryData(tilgangKey, { harTilgang: false });
    client.setQueryData(gammelTilgangKey, { harTilgang: false });
    const view = (brukerId: string) => (
        <QueryClientProvider client={client}>
            <Enkelttilgang brukerId={brukerId} />
        </QueryClientProvider>
    );
    const { container, rerender, unmount } = render(view('00000000001'));
    await waitFor(() => expect(container.querySelector('midlertidig-tilgang-skjema')).not.toBeNull());
    const first = container.querySelector('midlertidig-tilgang-skjema');
    if (!first) throw new Error('Skjemaet mangler');
    expect(first.brukerId).toBe('00000000001');
    expect(first.onSubmit).toBe(sendEnkelttilgang);
    expect(first.hasAttribute('brukerId')).toBe(false);
    first.dispatchEvent(new CustomEvent('enkelttilgang-opprettet'));
    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith(
        expect.objectContaining({ refetchType: 'none', predicate: expect.any(Function) })
    );
    expect(client.getQueryState(tilgangKey)?.isInvalidated).toBe(true);
    expect(client.getQueryState(gammelTilgangKey)?.isInvalidated).toBe(false);
    first.dispatchEvent(new CustomEvent('enkelttilgang-lukket'));
    expect(reload).not.toHaveBeenCalled();
    expect(first.suksesshandling?.tekst).toBe('Lukk og last siden på nytt');
    first.suksesshandling?.onClick();
    expect(reload).toHaveBeenCalledTimes(1);

    rerender(view('00000000002'));
    await waitFor(() => expect(container.querySelector('midlertidig-tilgang-skjema')?.brukerId).toBe('00000000002'));
    expect(first.isConnected).toBe(false);
    expect(first.brukerId).toBe('');
    expect(first.suksesshandling).toBeUndefined();
    first.dispatchEvent(new CustomEvent('enkelttilgang-opprettet'));
    expect(invalidate).toHaveBeenCalledTimes(1);
    const second = container.querySelector('midlertidig-tilgang-skjema');
    unmount();
    expect(second?.isConnected).toBe(false);
    expect(second?.brukerId).toBe('');
    expect(second?.suksesshandling).toBeUndefined();
    client.clear();
});

it.each([false, true])('viser sentrert innhold bare når backend tillater enkelttilgang: %s', async (kanOpprette) => {
    vi.mocked(hentEnkelttilgangStatus).mockResolvedValue(kanOpprette);
    const lastSkjema = vi.spyOn(skjemaModul, 'lastSkjema');
    const client = new QueryClient();
    const { container, queryByRole, queryAllByText, unmount } = render(
        <QueryClientProvider client={client}>
            <AvslattTilgang brukerId="00000000001" begrunnelse="Syntetisk tilgangsavslag." />
        </QueryClientProvider>
    );
    await waitFor(() => {
        expect(hentEnkelttilgangStatus).toHaveBeenCalled();
        expect(client.isFetching()).toBe(0);
    });
    expect(queryAllByText('Syntetisk tilgangsavslag.')).toHaveLength(kanOpprette ? 2 : 1);
    if (kanOpprette) {
        await waitFor(() => expect(container.querySelector('midlertidig-tilgang-skjema')).not.toBeNull());
        expect(lastSkjema).toHaveBeenCalledTimes(1);
        expect(queryByRole('heading', { name: 'Ikke tilgang til bruker' })).toBeVisible();
        expect(queryByRole('button', { name: 'Be om tilgang' })).toBeVisible();
    } else {
        expect(lastSkjema).not.toHaveBeenCalled();
        expect(container.querySelector('midlertidig-tilgang-skjema')).toBeNull();
        expect(queryByRole('heading', { name: 'Ikke tilgang til bruker' })).toBeNull();
        expect(queryByRole('button', { name: 'Be om tilgang' })).toBeNull();
    }
    unmount();
    client.clear();
});

it('laster først etter godkjent søkerettighet og sperrer åpning til skjemaet er lastet', async () => {
    const rettighet = Promise.withResolvers<boolean>();
    const innlasting = Promise.withResolvers<void>();
    const lastSkjema = vi.spyOn(skjemaModul, 'lastSkjema').mockImplementation(async () => {
        await innlasting.promise;
        return true;
    });
    vi.mocked(hentEnkelttilgangStatus).mockReturnValue(rettighet.promise);
    const client = new QueryClient();
    const { container, getByRole, unmount } = render(
        <QueryClientProvider client={client}>
            <Enkelttilgang brukerId="00000000001" />
        </QueryClientProvider>
    );
    expect(lastSkjema).not.toHaveBeenCalled();
    await act(async () => rettighet.resolve(true));
    await waitFor(() => expect(lastSkjema).toHaveBeenCalledTimes(1));
    expect(getByRole('button', { name: /Be om tilgang/ })).toBeDisabled();
    expect(container.querySelector('midlertidig-tilgang-skjema')).toBeNull();

    await act(async () => innlasting.resolve());
    await waitFor(() => expect(getByRole('button', { name: 'Be om tilgang' })).toBeEnabled());
    expect(container.querySelector('midlertidig-tilgang-skjema')?.brukerId).toBe('00000000001');
    unmount();
    client.clear();
});

it('viser lastefeil uten å opprette skjema eller prøve automatisk på nytt', async () => {
    vi.mocked(hentEnkelttilgangStatus).mockResolvedValue(true);
    const lastSkjema = vi.spyOn(skjemaModul, 'lastSkjema').mockRejectedValue(new Error('Kunne ikke laste modulen'));
    const client = new QueryClient();
    const { container, findByRole, queryByRole, unmount } = render(
        <QueryClientProvider client={client}>
            <Enkelttilgang brukerId="00000000001" />
        </QueryClientProvider>
    );
    expect(await findByRole('status')).toHaveTextContent(
        'Kunne ikke laste skjemaet for midlertidig tilgang. Last siden på nytt.'
    );
    expect(lastSkjema).toHaveBeenCalledTimes(1);
    expect(container.querySelector('midlertidig-tilgang-skjema')).toBeNull();
    expect(queryByRole('button', { name: 'Be om tilgang' })).toBeNull();
    expect(sendEnkelttilgang).not.toHaveBeenCalled();
    unmount();
    client.clear();
});

it('bruker gjeldende person når innlastingen fullføres etter personbytte', async () => {
    vi.mocked(hentEnkelttilgangStatus).mockResolvedValue(true);
    const innlasting = Promise.withResolvers<void>();
    const lastSkjema = vi.spyOn(skjemaModul, 'lastSkjema').mockImplementation(async () => {
        await innlasting.promise;
        return true;
    });
    const client = new QueryClient();
    const view = (brukerId: string) => (
        <QueryClientProvider client={client}>
            <Enkelttilgang brukerId={brukerId} />
        </QueryClientProvider>
    );
    const { container, rerender, unmount } = render(view('00000000001'));
    await waitFor(() => expect(lastSkjema).toHaveBeenCalledTimes(1));
    rerender(view('00000000002'));
    await waitFor(() => expect(hentEnkelttilgangStatus).toHaveBeenCalledWith('00000000002', expect.any(AbortSignal)));
    await act(async () => innlasting.resolve());
    await waitFor(() => expect(container.querySelector('midlertidig-tilgang-skjema')?.brukerId).toBe('00000000002'));
    expect(container.querySelectorAll('midlertidig-tilgang-skjema')).toHaveLength(1);
    unmount();
    client.clear();
});

it('oppretter ikke et element når innlastingen fullføres etter avmontering', async () => {
    vi.mocked(hentEnkelttilgangStatus).mockResolvedValue(true);
    const innlasting = Promise.withResolvers<void>();
    const lastSkjema = vi.spyOn(skjemaModul, 'lastSkjema').mockImplementation(async () => {
        await innlasting.promise;
        return true;
    });
    const client = new QueryClient();
    const { container, unmount } = render(
        <QueryClientProvider client={client}>
            <Enkelttilgang brukerId="00000000001" />
        </QueryClientProvider>
    );
    await waitFor(() => expect(lastSkjema).toHaveBeenCalledTimes(1));
    unmount();
    await act(async () => {
        innlasting.resolve();
        await client.getQueryCache().find({ queryKey: ['enkelttilgang-skjema'] })?.promise;
    });
    expect(container.querySelector('midlertidig-tilgang-skjema')).toBeNull();
    client.clear();
});
