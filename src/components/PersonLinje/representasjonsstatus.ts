import dayjs, { type Dayjs } from 'dayjs';
import type { Verge } from 'src/lib/types/modiapersonoversikt-api';

type Gyldighetsperiode = {
    gyldigFraOgMed?: string | null;
    gyldigTilOgMed?: string | null;
};

export type Representasjonsstatus = 'Aktiv' | 'Fremtidig' | 'Utgått';
export type RepresentasjonMedStatus<T> = { forhold: T; status: Representasjonsstatus };

export function useRepresentasjonsdato() {
    return dayjs();
}

export function hentRepresentasjonsstatus(
    { gyldigFraOgMed, gyldigTilOgMed }: Gyldighetsperiode,
    iDag: Dayjs,
    historisk = false
): Representasjonsstatus | null {
    const sluttdato = gyldigTilOgMed ? dayjs(gyldigTilOgMed) : null;
    if (historisk || sluttdato?.isBefore(iDag, 'day')) {
        return sluttdato?.isValid() && !iDag.isAfter(sluttdato.add(6, 'month'), 'day') ? 'Utgått' : null;
    }

    return gyldigFraOgMed && dayjs(gyldigFraOgMed).isAfter(iDag, 'day') ? 'Fremtidig' : 'Aktiv';
}

export function hentVergemalstatus(verge: Verge, iDag: Dayjs) {
    return hentRepresentasjonsstatus(verge.gyldighetsPeriode ?? {}, iDag, verge.historisk);
}

export function medSynligStatus<T>(
    forhold: T[],
    hentStatus: (forhold: T) => Representasjonsstatus | null
): RepresentasjonMedStatus<T>[] {
    return forhold.flatMap((forhold) => {
        const status = hentStatus(forhold);
        return status ? [{ forhold, status }] : [];
    });
}
