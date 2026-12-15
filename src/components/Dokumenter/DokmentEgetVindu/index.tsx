import { HStack } from '@navikt/ds-react';
import { getRouteApi } from '@tanstack/react-router';
import { AlertStripeFeil } from 'nav-frontend-alertstriper';
import { AlertBanner } from 'src/components/AlertBanner';
import DokumentVisning from 'src/components/Dokumenter/DokumentVisning';
import { getSaksdokumentUrl } from 'src/components/Dokumenter/utils';
import { CenteredLazySpinner } from 'src/components/LazySpinner';
import { ResultatSaksDokumenterFeilendeSystemer } from 'src/generated/modiapersonoversikt-api';
import { useSakerDokumenter } from 'src/lib/clients/modiapersonoversikt-api';
import { useOnMount } from 'src/utils/customHooks';

const routeApi = getRouteApi('/new/dokument');

function DokumentEgetVindu({ fnr }: { fnr: string }) {
    const { dokument, journalpost } = routeApi.useSearch();

    useOnMount(() => {
        document.title = 'Dokument';
    });

    if (!dokument) {
        return (
            <HStack>
                <AlertStripeFeil>Mangler dokumentURL</AlertStripeFeil>
            </HStack>
        );
    }
    if (!journalpost) {
        return <DokumentMedJournalpostOppslag fnr={fnr} dokument={dokument} />;
    }
    return <DokumentVisning fnr={fnr} url={getSaksdokumentUrl(journalpost, dokument)} />;
}

function DokumentMedJournalpostOppslag({ fnr, dokument }: { fnr: string; dokument: string }) {
    const { data, isPending, isError } = useSakerDokumenter();

    if (isPending) {
        return <CenteredLazySpinner />;
    }
    if (isError) {
        return <AlertBanner alerts={['Kunne ikke hente dokumentlisten. Prøv å laste siden på nytt.']} />;
    }

    const journalpost = data?.dokumenter.find((post) =>
        [post.hoveddokument, ...post.vedlegg].some((doc) => doc.dokumentreferanse === dokument)
    );
    if (!journalpost) {
        if (data?.feilendeSystemer.includes(ResultatSaksDokumenterFeilendeSystemer.JOARK_SIKKERHETSBEGRENSNING)) {
            return (
                <AlertBanner alerts={['Dokumentlisten er begrenset av tilgangsregler. Dokumentet kan være skjult.']} />
            );
        }
        if (
            data?.feilendeSystemer.some(
                (system) =>
                    system === ResultatSaksDokumenterFeilendeSystemer.SAF ||
                    system === ResultatSaksDokumenterFeilendeSystemer.JOARK
            )
        ) {
            return <AlertBanner alerts={['Kunne ikke hente hele dokumentlisten. Prøv å laste siden på nytt.']} />;
        }
        return <AlertBanner alerts={['Fant ikke dokumentet for denne personen. Kontroller lenken.']} />;
    }

    return <DokumentVisning fnr={fnr} url={getSaksdokumentUrl(journalpost.journalpostId, dokument)} />;
}

export default DokumentEgetVindu;
