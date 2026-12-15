import type { Innsending, Suksesshandling } from './types';

export interface MidlertidigTilgangSkjema extends HTMLElement {
    open: boolean;
    brukerId: string;
    onSubmit: Innsending | undefined;
    suksesshandling: Suksesshandling | undefined;
}

declare global {
    interface HTMLElementTagNameMap {
        'midlertidig-tilgang-skjema': MidlertidigTilgangSkjema;
    }
}
