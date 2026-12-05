import type { Innsending, Innsendingsresultat } from '@navikt/midlertidig-tilgang-skjema';
import { apiBaseUri, postConfig } from 'src/api/config';

const headers = { 'content-type': 'application/json', 'X-Modia-Enkelttilgang': '1' };

export async function hentEnkelttilgangStatus(brukerId: string, signal: AbortSignal): Promise<boolean> {
    const response = await fetch(`${apiBaseUri}/tilgang/enkelttilgang/status`, {
        ...postConfig({ fnr: brukerId }),
        headers,
        signal
    });
    if (!response.ok) throw new Error('Kunne ikke kontrollere rettighet til enkelttilgang');
    const body: unknown = await response.json();
    if (!body || typeof body !== 'object' || !('kanOpprette' in body) || typeof body.kanOpprette !== 'boolean') {
        throw new Error('Ugyldig svar ved kontroll av rettighet til enkelttilgang');
    }
    return body.kanOpprette;
}

function erInnsendingsresultat(body: unknown): body is Innsendingsresultat {
    if (!body || typeof body !== 'object' || !('status' in body)) return false;
    if (body.status === 'opprettet' || body.status === 'teknisk-feil' || body.status === 'ukjent') return true;
    return (
        body.status === 'valideringsfeil' &&
        'felter' in body &&
        Array.isArray(body.felter) &&
        body.felter.length > 0 &&
        body.felter.every((felt) => felt === 'begrunnelse' || felt === 'varighet' || felt === 'dato')
    );
}

export const sendEnkelttilgang: Innsending = async (foresporsel, { signal }) => {
    const response = await fetch(`${apiBaseUri}/tilgang/enkelttilgang`, {
        ...postConfig(foresporsel),
        headers,
        signal,
        redirect: 'error'
    });
    if (!response.ok) return { status: 'ukjent' };
    const body: unknown = await response.json();
    return erInnsendingsresultat(body) ? body : { status: 'ukjent' };
};
