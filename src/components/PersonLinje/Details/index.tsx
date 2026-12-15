import {
    EnvelopeClosedIcon,
    FileTextIcon,
    GavelSoundBlockIcon,
    HandHeartIcon,
    HouseIcon,
    PersonGroupIcon,
    PersonTallShortIcon,
    PiggybankIcon
} from '@navikt/aksel-icons';
import { Box, Heading, HGrid, HStack, Skeleton, VStack } from '@navikt/ds-react';
import { Navigate } from '@tanstack/react-router';
import type { ComponentProps, PropsWithChildren, ReactNode } from 'react';
import { AlertBanner } from 'src/components/AlertBanner';
import Card from 'src/components/Card';
import ErrorBoundary from 'src/components/ErrorBoundary';
import { FeatureToggles } from 'src/components/featureToggle/toggleIDs';
import useFeatureToggle from 'src/components/featureToggle/useFeatureToggle';
import { Representasjon } from 'src/components/PersonLinje/Details/Representasjon';
import { usePersonData } from 'src/lib/clients/modiapersonoversikt-api';
import { useOppslagsloggkandidat } from 'src/lib/oppslagslogg/OppslagsloggPilot';
import { Kjonn } from 'src/lib/types/modiapersonoversikt-api';
import DeltBosted from './DeltBosted';
import DodsdatoInfo from './DodsdatoInfo';
import DokumenterTemaOversikt from './DokumenterTemaOversikt';
import Familie from './Familie';
import FamilieGammel from './Familie/FamilieGammel';
import Flytting from './Flytting';
import FlyttingGammel from './FlyttingGammel';
import ForeldreAnsvar from './ForeldreAnsvar';
import KontaktInfo from './KontaktInfo';
import NavKontor from './NavKontor';
import NavKontorGammel from './NavKontor/NavKontorGammel';
import OppfolgingOversikt from './OppfolgingOversikt';
import OppgaverOversikt from './OppgaverOversikt';
import PdlLenke from './PdlLenke';
import RettsligHandleevne from './RettsligHandleevne';
import Sikkerhetstiltak from './Sikkerhetstiltak';
import SikkerhetstiltakBanner from './SikkerhetstiltakBanner';
import TilrettelagtKommunikasjon from './TilrettelagtKommunikasjon';
import TopKort from './TopKort';
import UtbetalingerOversikt from './UtbetalingerOversikt';
import YtelserOversikt from './YtelserOversikt';

export const HjemWrapper = () => {
    const featureToggle = useFeatureToggle(FeatureToggles.NyOversiktDesign);

    if (featureToggle.pending) {
        return <Skeleton variant="rectangle" height="100%" />;
    }

    if (!featureToggle.isOn) {
        return <Navigate to="/new/person/oversikt" replace />;
    }

    return (
        <PersondataWrapper>
            <PersonlinjeDetails />
        </PersondataWrapper>
    );
};

export const OversiktWrapper = () => (
    <PersondataWrapper>
        <PersonlinjeDetailsGammel />
    </PersondataWrapper>
);

function PersondataWrapper({ children }: PropsWithChildren) {
    const { errorMessages, isLoading, isError } = usePersonData();

    return (
        <ErrorBoundary>
            {isLoading ? (
                <Skeleton variant="rectangle" height="100%" />
            ) : isError ? (
                <AlertBanner alerts={errorMessages} />
            ) : (
                children
            )}
        </ErrorBoundary>
    );
}

function SeksjonWrapper({
    tittel,
    icon,
    children,
    className,
    gap = 'space-4'
}: PropsWithChildren<{
    tittel: string;
    icon?: ReactNode;
    className?: string;
    gap?: ComponentProps<typeof VStack>['gap'];
}>) {
    return (
        <VStack gap={gap} as="section" className={className}>
            <HStack gap="space-2" align="center" wrap={false}>
                <div>{icon}</div>
                <Heading size="small" level="3">
                    {tittel}
                </Heading>
            </HStack>
            {children}
        </VStack>
    );
}

function hentToppkortBakgrunnsklasse(kjonn: string | undefined, erDod: boolean): string | undefined {
    if (erDod) return 'bg-ax-bg-neutral-soft';
    if (kjonn === Kjonn.K) return 'bg-ax-bg-brand-magenta-moderate';
    if (kjonn === Kjonn.M) return 'bg-ax-bg-info-moderate';
    return undefined;
}

const PersonlinjeDetails = () => {
    const { data } = usePersonData();
    useOppslagsloggkandidat('HJEM', data?.person ? ['hjem'] : []);
    const kjonn = data?.person?.kjonn.firstOrNull()?.kode;
    const erDod = data?.person?.dodsdato?.isNotEmpty() ?? false;
    const bakgrunnsklasse = hentToppkortBakgrunnsklasse(kjonn, erDod);

    return (
        <Card className="overflow-auto">
            <VStack gap="space-32">
                <VStack gap="space-16">
                    <Box
                        paddingInline={{ xs: 'space-16', lg: 'space-64 space-32' }}
                        paddingBlock={{ xs: 'space-16', lg: 'space-24' }}
                        className={bakgrunnsklasse}
                    >
                        <HGrid columns={{ xs: 1, lg: '7fr 3fr' }} gap={{ xs: 'space-24', lg: 'space-32' }}>
                            <Box className="lg:pr-8 lg:pt-6">
                                <TopKort />
                            </Box>
                            <Box className="border-t border-ax-border-neutral-subtle pt-6 empty:hidden lg:border-t-0 lg:border-l lg:pl-8 lg:pt-6">
                                <NavKontor />
                            </Box>
                        </HGrid>
                    </Box>
                    <SikkerhetstiltakBanner />
                </VStack>

                <HGrid
                    columns={{ xs: 1, lg: 2 }}
                    gap={{ xs: 'space-32', lg: 'space-32 space-96' }}
                    align="start"
                    paddingInline={{ xs: 'space-16', lg: 'space-64 space-128' }}
                    paddingBlock={{ xs: 'space-16', lg: 'space-32 space-16' }}
                >
                    <VStack gap="space-32">
                        <SeksjonWrapper
                            tittel="Tema for dokumenter"
                            icon={<FileTextIcon aria-hidden fontSize="2rem" />}
                        >
                            <DokumenterTemaOversikt />
                        </SeksjonWrapper>
                        <SeksjonWrapper
                            tittel="Arbeidsrettet oppfølging"
                            icon={<PersonGroupIcon aria-hidden fontSize="2rem" />}
                        >
                            <OppfolgingOversikt />
                        </SeksjonWrapper>
                        <SeksjonWrapper tittel="Ytelser" icon={<HandHeartIcon aria-hidden fontSize="2rem" />}>
                            <YtelserOversikt />
                        </SeksjonWrapper>
                        <SeksjonWrapper tittel="Oppgaver" icon={<EnvelopeClosedIcon aria-hidden fontSize="2rem" />}>
                            <OppgaverOversikt />
                        </SeksjonWrapper>
                    </VStack>
                    <VStack gap="space-32">
                        <SeksjonWrapper tittel="Utbetalinger" icon={<PiggybankIcon aria-hidden fontSize="2rem" />}>
                            <UtbetalingerOversikt />
                        </SeksjonWrapper>
                        <SeksjonWrapper tittel="Familie" icon={<PersonTallShortIcon aria-hidden fontSize="2rem" />}>
                            <Familie />
                        </SeksjonWrapper>
                        <SeksjonWrapper
                            tittel="Representasjon og rettslig handleevne"
                            icon={<GavelSoundBlockIcon aria-hidden fontSize="2rem" />}
                            gap="space-16"
                        >
                            <Representasjon />
                        </SeksjonWrapper>
                        <SeksjonWrapper tittel="Flytting" icon={<HouseIcon aria-hidden fontSize="2rem" />}>
                            <Flytting />
                        </SeksjonWrapper>
                    </VStack>
                </HGrid>
            </VStack>
        </Card>
    );
};

const PersonlinjeDetailsGammel = () => {
    const { data } = usePersonData();
    useOppslagsloggkandidat('OVERSIKT', data?.person ? ['oversikt'] : []);

    return (
        <Card className="overflow-auto">
            <HStack gap="space-16" justify="space-between" padding="space-16">
                <VStack flexBasis="30%" flexGrow="1">
                    <DodsdatoInfo />
                    <KontaktInfo />
                </VStack>
                <VStack flexBasis="30%" flexGrow="1">
                    <FamilieGammel />
                    <ForeldreAnsvar />
                    <DeltBosted />
                    <TilrettelagtKommunikasjon />
                    <RettsligHandleevne />
                </VStack>
                <VStack flexBasis="30%" flexGrow="1">
                    <NavKontorGammel />
                    <Sikkerhetstiltak />
                    <FlyttingGammel />
                    <PdlLenke />
                </VStack>
            </HStack>
        </Card>
    );
};
