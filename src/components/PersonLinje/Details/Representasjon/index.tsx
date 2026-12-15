import { BodyShort, InlineMessage, VStack } from '@navikt/ds-react';
import { Fullmakt } from 'src/components/PersonLinje/Details/Representasjon/Fullmakt';
import { RettsligHandleevne } from 'src/components/PersonLinje/Details/Representasjon/RettsligHandleevne';
import Vergemal from 'src/components/PersonLinje/Details/Representasjon/Vergemal';
import { usePersonData } from 'src/lib/clients/modiapersonoversikt-api';
import { PersonDataFeilendeSystemer } from 'src/lib/types/modiapersonoversikt-api';
import {
    hentRepresentasjonsstatus,
    hentVergemalstatus,
    medSynligStatus,
    useRepresentasjonsdato
} from '../../representasjonsstatus';
import { Oppdragsliste } from './Oppdragsliste';

export const Representasjon = () => {
    const { data } = usePersonData();
    const iDag = useRepresentasjonsdato();
    if (!data) return null;

    const { person, feilendeSystemer } = data;
    const verger = medSynligStatus([...person.vergemal, ...person.historiskeVergemal], (verge) =>
        hentVergemalstatus(verge, iDag)
    );
    const fullmektige = medSynligStatus(person.fullmektige, ({ fullmakt }) =>
        hentRepresentasjonsstatus(fullmakt, iDag)
    );
    const fullmaktsgivere = medSynligStatus(person.fullmaktsgivere, (oppdrag) =>
        hentRepresentasjonsstatus(oppdrag, iDag)
    );
    const vergehavere = medSynligStatus(person.vergehavere, ({ aktivt }) => (aktivt ? 'Aktiv' : null));
    const reprApiFeil = [
        PersonDataFeilendeSystemer.REPR_API,
        PersonDataFeilendeSystemer.REPR_API_FULLMAKTSGIVERE,
        PersonDataFeilendeSystemer.REPR_API_VERGEHAVERE
    ].some((system) => feilendeSystemer.includes(system));
    const ingenData =
        !reprApiFeil &&
        fullmaktsgivere.isEmpty() &&
        vergehavere.isEmpty() &&
        verger.isEmpty() &&
        fullmektige.isEmpty() &&
        person.rettsligHandleevne.isEmpty();

    return (
        <VStack gap="space-16">
            {ingenData ? (
                <BodyShort size="small" textColor="subtle">
                    Ingen representasjonsdata
                </BodyShort>
            ) : (
                <>
                    <RettsligHandleevne />
                    <Vergemal verger={verger} />
                    <Fullmakt fullmektige={fullmektige} />
                    <Oppdragsliste
                        tittel="Er verge for"
                        oppdrag={vergehavere}
                        harFeil={feilendeSystemer.includes(PersonDataFeilendeSystemer.REPR_API_VERGEHAVERE)}
                    />
                    <Oppdragsliste
                        tittel="Har fullmakt for"
                        oppdrag={fullmaktsgivere}
                        harFeil={feilendeSystemer.includes(PersonDataFeilendeSystemer.REPR_API_FULLMAKTSGIVERE)}
                    />
                    {(fullmaktsgivere.length > 0 || vergehavere.length > 0) &&
                        feilendeSystemer.some(
                            (system) =>
                                system === PersonDataFeilendeSystemer.PDL_TREDJEPARTSPERSONER ||
                                system === PersonDataFeilendeSystemer.TILGANGSMASKINEN_TREDJEPARTSPERSONER
                        ) && (
                            <InlineMessage status="warning" size="small">
                                Noen personopplysninger kunne ikke hentes.
                            </InlineMessage>
                        )}
                </>
            )}
        </VStack>
    );
};
