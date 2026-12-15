import { Box, InlineMessage, Skeleton, VStack } from '@navikt/ds-react';
import { getRouteApi } from '@tanstack/react-router';
import Card from 'src/components/Card';
import ErrorBoundary from 'src/components/ErrorBoundary';
import { MeldingActionMenu } from 'src/components/Meldinger/Detail/MeldingActionMenu';
import { TraadOppgaver } from 'src/components/Meldinger/Detail/TraadOppgaver';
import { useFilterMeldinger, useTraader } from 'src/components/Meldinger/List/utils';
import { useSetTraadIdQueryParam } from 'src/components/Meldinger/useSetTraadIdQueryParam';
import { useOppslagsloggkandidat } from 'src/lib/oppslagslogg/OppslagsloggPilot';
import type { Traad } from 'src/lib/types/modiapersonoversikt-api';
import { formatterDatoTid } from 'src/utils/date-utils';
import { formaterDato } from 'src/utils/string-utils';
import { nyesteMelding, saksbehandlerTekst, traadKanBesvares } from '../List/utils';
import { Journalposter } from './Journalposter';
import { Meldinger } from './Meldinger';

const TraadDetailContent = ({ traad }: { traad: Traad }) => {
    useOppslagsloggkandidat('DIALOG', [traad.traadId]);
    const kanBesvares = traadKanBesvares(traad);
    const melding = nyesteMelding(traad);
    const sendtTilSladding = traad.meldinger.some((melding) => melding.sendtTilSladding);
    const avsluttetDato = traad.avsluttetDato || melding.avsluttetDato;
    const avsluttetAv = traad.avsluttetAv || melding.skrevetAvTekst;

    return (
        <Card
            as={VStack}
            background="neutral-soft"
            padding="space-8"
            overflow="auto"
            className="max-[479px]:h-full max-[479px]:min-h-0 max-[479px]:flex-1"
        >
            <VStack as="section" gap="space-4" padding="space-8" height="100%" aria-label="Dialogdetaljer">
                <MeldingActionMenu traad={traad} />
                <Journalposter journalposter={traad.journalposter} />
                <TraadOppgaver traadId={traad.traadId} />
                <Meldinger meldinger={traad.meldinger} />
                <Box>
                    <VStack gap="space-8">
                        {avsluttetDato && !kanBesvares && (
                            <InlineMessage status="warning" size="small">
                                Samtalen er avsluttet av {avsluttetAv ?? 'Systembruker'}{' '}
                                {formatterDatoTid(avsluttetDato)}
                            </InlineMessage>
                        )}
                        {melding.markertSomFeilsendtAv && (
                            <InlineMessage status="warning" size="small">
                                Markert som feilsendt av {saksbehandlerTekst(melding.markertSomFeilsendtAv)}{' '}
                                {melding.ferdigstiltDato && formaterDato(melding.ferdigstiltDato)}
                            </InlineMessage>
                        )}
                        {sendtTilSladding && (
                            <InlineMessage status="warning" size="small">
                                Tråden ligger til behandling for sladding
                            </InlineMessage>
                        )}
                        {traad.sattTilSladdingAv && sendtTilSladding && (
                            <InlineMessage status="warning" size="small">
                                Tråden er satt til sladding av {traad.sattTilSladdingAv}
                            </InlineMessage>
                        )}
                    </VStack>
                </Box>
            </VStack>
        </Card>
    );
};

const routeApi = getRouteApi('/new/person/meldinger');

const TraadDetailSection = ({ traadId }: { traadId?: string }) => {
    const filteredTraader = useFilterMeldinger();
    const selectedTraad = traadId ? filteredTraader.find((t) => t.traadId === traadId) : undefined;

    useSetTraadIdQueryParam();
    if (!filteredTraader.length) return null;

    if (traadId && !selectedTraad) {
        return (
            <InlineMessage className="p-2" status="warning">
                Tråden du valgte, ble ikke funnet.
            </InlineMessage>
        );
    }

    if (!selectedTraad) return null;

    return <TraadDetailContent traad={selectedTraad} />;
};

export const TraadDetail = () => {
    const { traadId } = routeApi.useSearch();
    const { isLoading } = useTraader();
    return (
        <ErrorBoundary key={traadId} errorText="Det oppstod en feil under visning av melding detaljer">
            {isLoading ? <Skeleton variant="rectangle" height="4rem" /> : <TraadDetailSection traadId={traadId} />}
        </ErrorBoundary>
    );
};
