import { act, render } from '@testing-library/react';
import { getEnvFromHost } from 'src/utils/environment';
import { afterEach, expect, it, vi } from 'vitest';
import { OppslagsloggPilot, useOppslagsloggkandidat } from './OppslagsloggPilot';

vi.mock('src/utils/environment', () => ({ getEnvFromHost: vi.fn() }));

afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

const Varsler = ({ viserVarsel }: { viserVarsel: boolean }) => {
    useOppslagsloggkandidat('VARSLER', viserVarsel ? ['varsel-1'] : []);
    return viserVarsel ? <span>Viser varsel</span> : null;
};

const vis = (personKey: string, viserVarsel: boolean) => (
    <OppslagsloggPilot personKey={personKey}>
        <Varsler viserVarsel={viserVarsel} />
    </OppslagsloggPilot>
);

it('sender først når innhold vises og lar et nytt personoppslag få sin egen hendelse', async () => {
    vi.mocked(getEnvFromHost).mockReturnValue('q2');
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);

    const { rerender } = render(vis('person-1', false));
    await act(async () => {});
    expect(fetch).not.toHaveBeenCalled();

    rerender(vis('person-1', true));
    await act(async () => {});
    expect(fetch).toHaveBeenCalledTimes(1);

    rerender(vis('person-1', false));
    rerender(vis('person-1', true));
    await act(async () => {});
    expect(fetch).toHaveBeenCalledTimes(1);

    rerender(vis('person-2', true));
    await act(async () => {});
    expect(fetch).toHaveBeenCalledTimes(2);
});

it('sender ingen kandidater i prod selv når personopplysninger vises', async () => {
    vi.mocked(getEnvFromHost).mockReturnValue('prod');
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    render(vis('person-1', true));
    await act(async () => {});

    expect(fetch).not.toHaveBeenCalled();
});
