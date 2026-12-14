export type Varighet = { type: 'ut-dagen' } | { type: 'tre-dager' } | { type: 'egendefinert'; tilDato: string };

export interface Innsendingsforesporsel {
    brukerId: string;
    begrunnelse: string;
    varighet: Varighet;
}

export type Innsendingsresultat =
    | { status: 'opprettet' }
    | { status: 'valideringsfeil'; felter: ('begrunnelse' | 'varighet' | 'dato')[] }
    | { status: 'teknisk-feil' }
    | { status: 'ukjent' };

export type Innsending = (
    foresporsel: Innsendingsforesporsel,
    options: { signal: AbortSignal }
) => Promise<Innsendingsresultat>;

export interface Suksesshandling {
    tekst: string;
    onClick: () => void;
}
