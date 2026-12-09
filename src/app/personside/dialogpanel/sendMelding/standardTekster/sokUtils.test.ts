import type { Tekst } from 'src/lib/types/skrivestotte';
import { rapporterBruk } from 'src/utils/standardtekster';

const tekst: Tekst = {
    id: 'standardtekst-id',
    overskrift: 'En standardtekst',
    tags: [],
    innhold: { nb_NO: 'Innhold på bokmål.' },
    vekttall: 1
};

beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

test.each(['/', '/modiapersonoversikt/'])('rapporterer bruk til samme origin med base %s', (base) => {
    vi.stubEnv('BASE_URL', base);

    rapporterBruk(tekst);

    const forventetUrl = `${base}proxy/modia-skrivestotte/skrivestotte/statistikk/${tekst.id}`;
    expect(fetch).toHaveBeenCalledWith(forventetUrl, { method: 'POST' });
});

test('logger HTTP-status ved mislykket statistikkall', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 503 }));
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});

    rapporterBruk(tekst);

    await vi.waitFor(() =>
        expect(warning).toHaveBeenCalledWith('Kunne ikke registrere bruk av standardtekst.', { status: 503 })
    );
});

test('håndterer avvist statistikkall uten ubehandlet promise eller feilinnhold i loggen', async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError('Failed to fetch'));
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});

    rapporterBruk(tekst);

    await vi.waitFor(() => expect(warning).toHaveBeenCalledWith('Kunne ikke registrere bruk av standardtekst.'));
});
