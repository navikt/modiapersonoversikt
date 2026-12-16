import { act, renderHook, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import useDraft, { type Draft } from './use-draft';

const context = { fnr: 'syntetisk-fnr', traadId: 'traad&1' };
const draft: Draft = {
    owner: 'syntetisk-eier',
    content: 'Et lagret utkast',
    context,
    created: '2026-01-01T10:00:00'
};

afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

test('henter utkast med eksakt kontekst i JSON og uten spørringsparametere', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json([draft]));
    vi.stubGlobal('fetch', fetchMock);
    const ifPresent = vi.fn();

    renderHook(() => useDraft(context, ifPresent));

    await waitFor(() => expect(ifPresent).toHaveBeenCalledWith(draft));
    const draftUrl = import.meta.env.VITE_DRAFT_URL ?? `${import.meta.env.BASE_URL}proxy/modia-draft`;
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(`${draftUrl}/api/draft/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ context, exact: true })
    });
});

test('laster ikke utkast eller prøver GET på nytt ved HTTP-feil', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json([draft], { status: 500 }));
    vi.stubGlobal('fetch', fetchMock);
    const ifPresent = vi.fn();

    await act(async () => {
        renderHook(() => useDraft(context, ifPresent));
    });

    expect(ifPresent).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledOnce();
});
