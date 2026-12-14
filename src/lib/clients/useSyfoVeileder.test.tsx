import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { HttpResponse, http } from 'msw';
import type { PropsWithChildren } from 'react';
import { apiBaseUri } from 'src/api/config';
import { SyfoVeilederStatus } from 'src/generated/modiapersonoversikt-api';
import { aktivBrukerAtom } from 'src/lib/state/context';
import { server } from 'src/mock/node';
import { afterEach, expect, it } from 'vitest';
import { useSyfoVeileder } from './modiapersonoversikt-api';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

afterEach(() => queryClient.clear());

function renderVeileder() {
    const store = createStore();
    store.set(aktivBrukerAtom, 'person-a');
    const wrapper = ({ children }: PropsWithChildren) => (
        <Provider store={store}>
            <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        </Provider>
    );
    return { ...renderHook(useSyfoVeileder, { wrapper }), store };
}

it('henter dagens syfoveileder for aktiv person og fjerner forrige veileder ved personbytte', async () => {
    const foresporsler: unknown[] = [];
    server.use(
        http.post(`${apiBaseUri}/oppfolging/sykefravaeroppfolging/veileder`, async ({ request }) => {
            const body = await request.json();
            foresporsler.push(body);
            return HttpResponse.json(
                foresporsler.length === 1
                    ? { status: SyfoVeilederStatus.FUNNET, navn: 'Test Syfoveileder' }
                    : { status: SyfoVeilederStatus.IKKE_TILDELT }
            );
        })
    );
    const { result, store } = renderVeileder();

    await waitFor(() => expect(result.current.data?.navn).toBe('Test Syfoveileder'));
    expect(result.current.errorMessages).toEqual([]);
    act(() => store.set(aktivBrukerAtom, 'person-b'));
    expect(result.current.data).toBeUndefined();
    await waitFor(() => expect(result.current.data?.status).toBe(SyfoVeilederStatus.IKKE_TILDELT));
    expect(foresporsler).toEqual([{ fnr: 'person-a' }, { fnr: 'person-b' }]);
    expect(result.current.errorMessages).toEqual([]);
});

it.each([
    [403, 'Du har ikke tilgang til veileder for sykefraværsoppfølging'],
    [502, 'Kunne ikke laste veileder for sykefraværsoppfølging']
])('viser riktig feilmelding ved HTTP %i', async (status, melding) => {
    server.use(
        http.post(`${apiBaseUri}/oppfolging/sykefravaeroppfolging/veileder`, () =>
            HttpResponse.json({ status, title: 'Oppslaget feilet' }, { status })
        )
    );
    const { result } = renderVeileder();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.errorMessages).toEqual([melding]);
});

it.each([
    [SyfoVeilederStatus.MANGLER_TILGANG, 'Du har ikke tilgang til veileder for sykefraværsoppfølging'],
    [SyfoVeilederStatus.FEIL, 'Kunne ikke laste veileder for sykefraværsoppfølging']
])('viser feilstatus %s også ved vellykket HTTP-respons', async (status, melding) => {
    server.use(
        http.post(`${apiBaseUri}/oppfolging/sykefravaeroppfolging/veileder`, () => HttpResponse.json({ status }))
    );
    const { result } = renderVeileder();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.errorMessages).toEqual([melding]);
});
