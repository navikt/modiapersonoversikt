import { apiBaseUri, postConfig } from 'src/api/config';
import { toast } from 'src/components/toasts';

export const oppslagsloggPilotUrl = `${apiBaseUri}/oppslagslogg-kandidater`;

const prioritet = {
    PERSONOPPSLAG: 3,
    HJEM: 1,
    OVERSIKT: 1,
    MELDINGER: 1,
    DIALOG: 2,
    OPPFOLGING: 1,
    UTBETALINGER: 1,
    UTBETALING: 2,
    YTELSER: 1,
    YTELSE: 2,
    DOKUMENTER: 1,
    DOKUMENT: 2,
    VARSLER: 1,
    VARSEL: 2
} as const;

export type Oppslagshandling = keyof typeof prioritet;
export type RegistrerOppslag = (handling: Oppslagshandling, visteNokler: readonly string[]) => void;

export function opprettOppslagsregistrering(
    send: (handling: Oppslagshandling) => void,
    standardoversiktVedOppslag = false
): RegistrerOppslag {
    const vist = new Map<Oppslagshandling, Set<string>>();
    let kandidat: Oppslagshandling | undefined;
    let standardoversiktInngarIOppslaget = standardoversiktVedOppslag;

    return (handling, visteNokler) => {
        const sett = vist.get(handling) ?? new Set<string>();
        if (visteNokler.every((nokkel) => sett.has(nokkel))) return;
        for (const nokkel of visteNokler) sett.add(nokkel);
        vist.set(handling, sett);

        if (standardoversiktInngarIOppslaget && (handling === 'HJEM' || handling === 'OVERSIKT')) {
            standardoversiktInngarIOppslaget = false;
            return;
        }

        // Liste og automatisk valgt detalj kan vises i samme React-commit.
        if (kandidat === undefined) {
            queueMicrotask(() => {
                if (kandidat === undefined) return;
                const handling = kandidat;
                kandidat = undefined;
                send(handling);
            });
        }
        if (kandidat === undefined || prioritet[handling] > prioritet[kandidat]) kandidat = handling;
    };
}

export function opprettPilottransport() {
    let av = false;
    let harVarslet = false;

    const varsleFeil = () => {
        if (harVarslet) return;
        harVarslet = true;
        toast.warning('Kunne ikke sende testlinjen til Team Logs');
    };

    return async (handling: Oppslagshandling) => {
        if (av) return;

        try {
            const response = await fetch(oppslagsloggPilotUrl, {
                ...postConfig({ handling }),
                mode: 'same-origin',
                redirect: 'error',
                referrerPolicy: 'no-referrer'
            });

            if (response.status === 404) av = true;
            if (response.status !== 204) varsleFeil();
        } catch {
            varsleFeil();
        }
    };
}
