import { createLazyFileRoute } from '@tanstack/react-router';
import DokumentEgetVindu from 'src/components/Dokumenter/DokmentEgetVindu';
import WaitForUserLoaded from 'src/components/WaitForUserLoaded';
import { OppslagsloggPilot } from 'src/lib/oppslagslogg/OppslagsloggPilot';

export const Route = createLazyFileRoute('/new/dokument')({
    component: DokumentRoute
});

function DokumentRoute() {
    return (
        <WaitForUserLoaded>
            {({ fnr }) => (
                <OppslagsloggPilot personKey={fnr}>
                    <DokumentEgetVindu fnr={fnr} />
                </OppslagsloggPilot>
            )}
        </WaitForUserLoaded>
    );
}
