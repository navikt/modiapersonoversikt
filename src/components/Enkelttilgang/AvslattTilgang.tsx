import { Alert, BodyLong, Heading, VStack } from '@navikt/ds-react';
import { Enkelttilgang } from '.';

export function AvslattTilgang({ begrunnelse, brukerId }: { begrunnelse?: string | null; brukerId?: string }) {
    return (
        <VStack className="flex-1">
            <Alert variant="warning">{begrunnelse ?? 'Du har ikke tilgang til denne brukeren.'}</Alert>
            <VStack align="center" padding={{ xs: 'space-16', md: 'space-32' }}>
                <VStack gap="space-24" align="start" width="100%" maxWidth="38.75rem">
                    {brukerId && (
                        <Enkelttilgang key={brukerId} brukerId={brukerId}>
                            <Heading level="1" size="medium">
                                Ikke tilgang til bruker
                            </Heading>
                            <BodyLong>{begrunnelse ?? 'Du har ikke tilgang til denne brukeren.'}</BodyLong>
                        </Enkelttilgang>
                    )}
                </VStack>
            </VStack>
        </VStack>
    );
}
