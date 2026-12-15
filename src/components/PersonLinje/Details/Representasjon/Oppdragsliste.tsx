import { Accordion, BodyShort, Heading, InlineMessage, VStack } from '@navikt/ds-react';
import { KopierFnrKnapp } from 'src/components/PersonLinje/common/KopierFnrKnapp';
import Personopplysninger from 'src/components/PersonLinje/Personopplysninger';
import { hentSkjulingsaarsakTekst } from 'src/components/PersonLinje/skjulingsaarsak';
import { hentNavn, hentPeriodeTekst } from 'src/components/PersonLinje/utils';
import type { Fullmaktsoppdrag, Vergeoppdrag } from 'src/lib/types/modiapersonoversikt-api';
import { formaterRettighetstemaer } from 'src/utils/fullmakt-utils';
import { formaterDato } from 'src/utils/string-utils';
import type { RepresentasjonMedStatus, Representasjonsstatus } from '../../representasjonsstatus';
import { StatusTag } from './StatusTag';

type Oppdrag = Fullmaktsoppdrag | Vergeoppdrag;

function hentOppdragsnavn({ person }: Oppdrag) {
    return person.skjulingsaarsak
        ? hentSkjulingsaarsakTekst(person.skjulingsaarsak, person.tilgangsavslag)
        : hentNavn(person.navn, 'Navn ikke tilgjengelig');
}

function Oppdragsdetaljer({ oppdrag }: { oppdrag: Oppdrag }) {
    const { person } = oppdrag;
    const leserettigheter = formaterRettighetstemaer(oppdrag.leserettigheter);
    const skriverettigheter = formaterRettighetstemaer(oppdrag.skriverettigheter);
    return (
        <VStack gap="space-8">
            <Personopplysninger skjulingsaarsak={person.skjulingsaarsak} tilgangsavslag={person.tilgangsavslag}>
                <VStack align="start">
                    <BodyShort size="small">{hentNavn(person.navn, 'Navn ikke tilgjengelig')}</BodyShort>
                    {person.ident && <KopierFnrKnapp fnr={person.ident} />}
                </VStack>
            </Personopplysninger>
            {'aktivt' in oppdrag ? (
                <>
                    <BodyShort size="small">Vergemålstype: {oppdrag.vergemaalstype}</BodyShort>
                    <BodyShort size="small">Gyldig fra: {formaterDato(oppdrag.gyldigFraOgMed)}</BodyShort>
                </>
            ) : (
                <BodyShort size="small">
                    Gyldig: {hentPeriodeTekst(oppdrag.gyldigFraOgMed, oppdrag.gyldigTilOgMed)}
                </BodyShort>
            )}
            {leserettigheter && <BodyShort size="small">Leserettigheter: {leserettigheter}</BodyShort>}
            {skriverettigheter && <BodyShort size="small">Skriverettigheter: {skriverettigheter}</BodyShort>}
        </VStack>
    );
}

export function Oppdragsliste({
    tittel,
    oppdrag,
    harFeil
}: {
    tittel: 'Er verge for' | 'Har fullmakt for';
    oppdrag: RepresentasjonMedStatus<Oppdrag>[];
    harFeil: boolean;
}) {
    if (oppdrag.length === 0 && !harFeil) {
        return null;
    }
    const rekkefolge: Record<Representasjonsstatus, number> = { Aktiv: 0, Fremtidig: 1, Utgått: 2 };
    const sortert = oppdrag.toSorted(
        (a, b) =>
            rekkefolge[a.status] - rekkefolge[b.status] ||
            b.forhold.gyldigFraOgMed.localeCompare(a.forhold.gyldigFraOgMed) ||
            String(a.forhold.id).localeCompare(String(b.forhold.id))
    );
    return (
        <VStack gap="space-8" as="section" aria-label={tittel}>
            <Heading size="xsmall" level="4">
                {tittel}
            </Heading>
            {harFeil && (
                <InlineMessage status="warning" size="small">
                    {tittel === 'Er verge for'
                        ? 'Kunne ikke hente hvem personen er verge for.'
                        : 'Kunne ikke hente hvem personen har fullmakt for.'}
                </InlineMessage>
            )}
            {sortert.length > 0 && (
                <Accordion size="small" indent={false}>
                    {sortert.map(({ forhold, status }) => (
                        <Accordion.Item key={forhold.id}>
                            <Accordion.Header className="wrap-anywhere">
                                <VStack as="span" align="start">
                                    <span>{hentOppdragsnavn(forhold)}</span>
                                    <StatusTag status={status} />
                                </VStack>
                            </Accordion.Header>
                            <Accordion.Content>
                                <Oppdragsdetaljer oppdrag={forhold} />
                            </Accordion.Content>
                        </Accordion.Item>
                    ))}
                </Accordion>
            )}
        </VStack>
    );
}
