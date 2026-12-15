import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const getEnvFromHost = vi.hoisted(() => vi.fn(() => 'mock'));
vi.mock('src/utils/environment', () => ({ getEnvFromHost }));

const get = vi.fn();
let scripts: HTMLScriptElement[];

beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    get.mockReset();
    getEnvFromHost.mockReturnValue('mock');
    vi.stubGlobal('customElements', { get });
    scripts = [];
    vi.spyOn(document.head, 'append').mockImplementation((...nodes) => {
        for (const node of nodes) {
            if (node instanceof HTMLScriptElement) scripts.push(node);
        }
    });
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

function hentScript() {
    const script = scripts[0];
    if (!script) throw new Error('Script mangler');
    return script;
}

it.each(['mock', 'q2', 'prod'])(
    'laster én versjonslåst modul for %s og venter på registrering',
    async (environment) => {
        getEnvFromHost.mockReturnValue(environment);
        const { lastSkjema } = await import('./lastSkjema');
        const resultat = lastSkjema();
        expect(lastSkjema()).toBe(resultat);
        const script = hentScript();
        expect(script.type).toBe('module');
        expect(script.src).toBe(
            `https://cdn.nav.no/personoversikt/midlertidig-tilgang-skjema/${environment === 'prod' ? 'prod' : 'dev'}/0.1.3/midlertidig-tilgang-skjema.wc.js`
        );
        expect(scripts).toHaveLength(1);
        get.mockReturnValue(HTMLElement);
        script.dispatchEvent(new Event('load'));
        await expect(resultat).resolves.toBe(true);
        expect(vi.getTimerCount()).toBe(0);
        await expect(lastSkjema()).resolves.toBe(true);
        expect(scripts).toHaveLength(1);
    }
);

it('bruker et allerede registrert skjema uten å laste et script', async () => {
    get.mockReturnValue(HTMLElement);
    const { lastSkjema } = await import('./lastSkjema');
    await expect(lastSkjema()).resolves.toBe(true);
    expect(scripts).toHaveLength(0);
});

it('avviser nettverksfeil uten automatisk nytt forsøk', async () => {
    const { lastSkjema } = await import('./lastSkjema');
    const resultat = lastSkjema();
    const rejection = expect(resultat).rejects.toThrow('Kunne ikke laste tilgangsskjema fra CDN');
    const remove = vi.spyOn(hentScript(), 'remove');
    hentScript().dispatchEvent(new Event('error'));
    await rejection;
    expect(lastSkjema()).toBe(resultat);
    expect(remove).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
});

it('avviser en modul som ikke registrerer webkomponenten', async () => {
    const { lastSkjema } = await import('./lastSkjema');
    const resultat = lastSkjema();
    const rejection = expect(resultat).rejects.toThrow('Tilgangsskjemaet ble ikke registrert');
    const remove = vi.spyOn(hentScript(), 'remove');
    hentScript().dispatchEvent(new Event('load'));
    await rejection;
    expect(remove).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
});

it('avbryter innlastingen etter 15 sekunder', async () => {
    const { lastSkjema } = await import('./lastSkjema');
    const resultat = lastSkjema();
    const rejection = expect(resultat).rejects.toThrow('Tidsavbrudd ved lasting av tilgangsskjema');
    const remove = vi.spyOn(hentScript(), 'remove');
    await vi.advanceTimersByTimeAsync(14999);
    expect(remove).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await rejection;
    expect(remove).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
});
