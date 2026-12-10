import { BodyShort, Button, VStack } from '@navikt/ds-react';
import type { MidlertidigTilgangSkjema } from '@navikt/midlertidig-tilgang-skjema';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useRef } from 'react';
import { hentEnkelttilgangStatus, sendEnkelttilgang } from './api';
import { lastSkjema } from './lastSkjema';

export function Enkelttilgang({ brukerId, children }: { brukerId: string; children?: ReactNode }) {
    const queryClient = useQueryClient();
    const container = useRef<HTMLDivElement>(null);
    const skjema = useRef<MidlertidigTilgangSkjema | null>(null);
    const status = useQuery({
        queryKey: ['enkelttilgang-status', brukerId],
        queryFn: ({ signal }) => hentEnkelttilgangStatus(brukerId, signal),
        retry: false,
        staleTime: 0,
        gcTime: 0,
        refetchOnMount: 'always'
    });
    const kanOpprette = status.data === true && !status.isError;
    const innlasting = useQuery({
        queryKey: ['enkelttilgang-skjema'],
        queryFn: lastSkjema,
        enabled: kanOpprette,
        staleTime: Infinity,
        gcTime: Infinity,
        retry: false,
        retryOnMount: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false
    });
    const skjemaLastet = innlasting.data === true && !innlasting.isError;

    useEffect(() => {
        if (!kanOpprette || !skjemaLastet || !container.current) return;
        const element = document.createElement('midlertidig-tilgang-skjema');
        element.brukerId = brukerId;
        element.onSubmit = sendEnkelttilgang;
        element.suksesshandling = {
            tekst: 'Lukk og last siden på nytt',
            onClick: () => window.location.reload()
        };
        const opprettet = () => {
            void queryClient.invalidateQueries({
                refetchType: 'none',
                predicate: ({ queryKey }) => queryKey[0] === 'post' && queryKey[1] === '/rest/tilgang'
            });
        };
        element.addEventListener('enkelttilgang-opprettet', opprettet);
        container.current.append(element);
        skjema.current = element;
        return () => {
            element.removeEventListener('enkelttilgang-opprettet', opprettet);
            element.suksesshandling = undefined;
            element.remove();
            skjema.current = null;
        };
    }, [brukerId, kanOpprette, skjemaLastet, queryClient]);

    if (status.isError) {
        return <p role="status">Kunne ikke kontrollere om du kan be om enkelttilgang. Last siden på nytt.</p>;
    }
    if (!kanOpprette) return null;

    return (
        <VStack ref={container} gap="space-24" align="start">
            {children}
            <VStack gap="space-16" align="start">
                <BodyShort>Du kan be om midlertidig tilgang til brukeren.</BodyShort>
                {innlasting.isError ? (
                    <p role="status">Kunne ikke laste skjemaet for midlertidig tilgang. Last siden på nytt.</p>
                ) : (
                    <Button
                        type="button"
                        disabled={!skjemaLastet}
                        loading={innlasting.isFetching}
                        onClick={() => {
                            if (skjema.current) skjema.current.open = true;
                        }}
                    >
                        Be om tilgang
                    </Button>
                )}
            </VStack>
        </VStack>
    );
}
