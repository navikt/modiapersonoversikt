import { parseTekst } from '@navikt/tag-input';
import type * as StandardTekster from 'src/lib/types/skrivestotte';
import type { AutofullforMap, Tekster } from 'src/lib/types/skrivestotte';
import { loggEvent, loggWarning } from 'src/utils/logger/frontendLogger';

export function rapporterBruk(tekst: StandardTekster.Tekst): void {
    void fetch(`${import.meta.env.BASE_URL}proxy/modia-skrivestotte/skrivestotte/statistikk/${tekst.id}`, {
        method: 'POST'
    })
        .then((response) => {
            if (!response.ok) {
                console.warn('Kunne ikke registrere bruk av standardtekst.', { status: response.status });
            }
        })
        .catch(() => {
            console.warn('Kunne ikke registrere bruk av standardtekst.');
        });
}

export function sokEtterTekster(data: Tekster | undefined, query: string): Array<StandardTekster.Tekst> {
    const tekster: Array<StandardTekster.Tekst> = data ? Object.values(data) : [];
    if (query === '' || tekster.length === 0) {
        return tekster;
    }

    const { tags: queryTags, text } = parseTekst(query);

    const tags = queryTags.map((tag) => tag.toLowerCase());
    const words = text
        .split(' ')
        .map((word) => word.toLowerCase().replace('#', ''))
        .filter((it) => it);

    return tekster
        .filter((tekst) => {
            const searchTags = tekst.tags.map((tag) => tag.toLowerCase());
            return tags.every((tag) => searchTags.includes(tag));
        })
        .filter((tekst) => {
            const matchtext = [tekst.overskrift, Object.values(tekst.innhold).join('\u0000'), tekst.tags.join('\u0000')]
                .join('\u0000')
                .toLowerCase();

            return words.every((word) => matchtext.includes(word));
        });
}

export function erGyldigValg(tekst: StandardTekster.Tekst | undefined, locale: string): tekst is StandardTekster.Tekst {
    if (!tekst) {
        return false;
    }
    const locales = Object.keys(tekst.innhold);
    return locales.includes(locale);
}

const isAutofullforKey = (key: string, autofullforMap: AutofullforMap): key is keyof AutofullforMap => {
    const keys = Object.keys(autofullforMap);

    return keys.includes(key);
};

export function autofullfor(tekst: string, autofullforMap: AutofullforMap): string {
    return tekst.replace(/\[(.*?)\]/g, (_fullmatch, key: string) => {
        if (!isAutofullforKey(key, autofullforMap)) {
            loggWarning(new Error(`Standardtekster::autofullfor Fant ikke nøkkel: ${key}`));
            loggEvent('manglendeNokkel', 'autofullfør', { nøkkel: key });
            return '[ukjent nøkkel]';
        }

        return autofullforMap[key] || '[fant ingen verdi]';
    });
}
