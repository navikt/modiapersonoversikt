import { Alert, Box, Heading, HStack, Skeleton, VStack } from '@navikt/ds-react';
import { createLazyFileRoute, Navigate, Outlet, useRouter, useRouterState } from '@tanstack/react-router';
import { useAtomValue } from 'jotai';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { Group, Panel, Separator, useDefaultLayout } from 'react-resizable-panels';
import { AvslattTilgang } from 'src/components/Enkelttilgang/AvslattTilgang';
import { TraadList } from 'src/components/Meldinger/List';
import { MeldingPanel } from 'src/components/melding/MeldingPanel';
import { PersonLinje } from 'src/components/PersonLinje';
import { PersonSidebarMenu } from 'src/components/PersonSidebar';
import { YtelserList } from 'src/components/ytelser/List';
import { useTilgangskontroll } from 'src/lib/clients/modiapersonoversikt-api';
import { OppslagsloggPilot } from 'src/lib/oppslagslogg/OppslagsloggPilot';
import { aktivBrukerAtom } from 'src/lib/state/context';
import { meldingPanelIsOpenAtom } from 'src/lib/state/dialog';
export const Route = createLazyFileRoute('/new/person')({
    component: PersonRoute
});

function PersonRoute() {
    const aktivBruker = useAtomValue(aktivBrukerAtom);

    if (!aktivBruker) {
        return <Navigate to="/" />;
    }

    return <PersonRouteMedTilgang />;
}

function PersonRouteMedTilgang() {
    const tilgang = useTilgangskontroll();
    const brukerId = useAtomValue(aktivBrukerAtom);
    const router = useRouter();
    const apnerStandardoversikt = useCallback(
        () =>
            ['/new/person', '/new/person/', '/new/person/hjem', '/new/person/oversikt'].includes(
                router.state.location.pathname
            ),
        [router]
    );

    if (tilgang.isPending) return <Skeleton variant="rectangle" height="4rem" />;
    if (tilgang.isError)
        return (
            <div className="flex-1">
                <Alert variant="error">Beklager. Det oppsto en feil ved sjekk av tilgang til bruker.</Alert>
            </div>
        );
    if (!tilgang.data.harTilgang) {
        return <AvslattTilgang begrunnelse={tilgang.data.message} brukerId={brukerId} />;
    }
    return (
        <OppslagsloggPilot personKey={brukerId} vedPersonoppslag={apnerStandardoversikt}>
            <PersonLayout />
        </OppslagsloggPilot>
    );
}

const MOBILE_BREAKPOINT = '(max-width: 479px)';

const useIsMobile = () => {
    const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_BREAKPOINT).matches);

    useEffect(() => {
        const mql = window.matchMedia(MOBILE_BREAKPOINT);
        const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
        mql.addEventListener('change', handler);
        return () => mql.removeEventListener('change', handler);
    }, []);

    return isMobile;
};

const ResizeHandle = () => (
    <Separator
        aria-label="Dra for å endre størrelse på panel"
        className="hover:bg-ax-bg-neutral-moderate-hover w-1 cursor-col-resize focus:bg-ax-brand-blue-100"
    />
);

function PersonLayout() {
    const isMeldinger = useRouterState({
        select: (s) => s.matches.some((m) => m.routeId.includes('/meldinger'))
    });
    const isYtelser = useRouterState({
        select: (s) => s.matches.some((m) => m.routeId.includes('/ytelser'))
    });

    const outerLayout = useDefaultLayout({
        id: 'panel-layout-meldinger-outer',
        storage: localStorage,
        // Rekkefølgen må matche rekkefølgen panelene rendres i, ellers blir lagre- og lesenøkkelen ulik
        panelIds: ['person-panel', 'ikke-lukkbar-ny-melding']
    });

    const innerLayout = useDefaultLayout({
        id: 'panel-layout-meldinger-inner',
        storage: localStorage,
        panelIds: ['list-panel', 'main-content-panel']
    });

    const isMobile = useIsMobile();
    const isOpen = useAtomValue(meldingPanelIsOpenAtom);

    const listPanel = isMeldinger ? (
        <VStack
            height={{ sm: '100%' }}
            overflow={{ sm: 'hidden' }}
            className={isMobile ? 'h-full min-h-0 overflow-hidden' : undefined}
        >
            <Heading size="small" visuallyHidden level="2">
                Dialoger
            </Heading>
            <TraadList />
        </VStack>
    ) : isYtelser ? (
        <VStack height={{ sm: '100%' }} overflow={{ sm: 'hidden' }}>
            <Heading size="small" visuallyHidden level="2">
                Ytelser
            </Heading>
            <YtelserList />
        </VStack>
    ) : null;

    return (
        <VStack className="new-modia overflow-hidden" flexGrow="1" gap="space-4" data-testid="person-route">
            <VStack className="shrink-0 overflow-auto">
                <PersonLinje />
            </VStack>
            <HStack minHeight="0" gap="space-4" wrap={false} className="h-full" as="main" id="main-content">
                <VStack>
                    <PersonSidebarMenu />
                </VStack>
                <Group
                    defaultLayout={outerLayout.defaultLayout}
                    orientation="horizontal"
                    onLayoutChange={(layout) => {
                        outerLayout.onLayoutChanged(layout, { isUserInteraction: true });
                    }}
                >
                    <Panel className="overflow-hidden" id="person-panel">
                        {isMobile && isMeldinger ? (
                            <VStack className="h-full min-h-0 overflow-hidden" gap="space-4">
                                {listPanel && (
                                    <div
                                        className="min-h-0 flex-1 overflow-y-auto overscroll-contain [@media(max-height:600px)]:grow-[0.75]"
                                        data-testid="mobile-meldinger-list-pane"
                                    >
                                        {listPanel}
                                    </div>
                                )}
                                <div
                                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain [@media(max-height:600px)]:grow-[1.25]"
                                    data-testid="mobile-meldinger-detail-pane"
                                >
                                    <VStack className="h-full min-h-0" gap="space-4">
                                        <Suspense>
                                            <Outlet />
                                        </Suspense>
                                    </VStack>
                                </div>
                            </VStack>
                        ) : isMobile ? (
                            <VStack className="h-full overflow-auto" gap="space-4">
                                {listPanel}
                                <VStack gap="space-4">
                                    <Suspense>
                                        <Outlet />
                                    </Suspense>
                                </VStack>
                            </VStack>
                        ) : (
                            <Group
                                defaultLayout={innerLayout.defaultLayout}
                                orientation="horizontal"
                                onLayoutChange={(layout) => {
                                    innerLayout.onLayoutChanged(layout, { isUserInteraction: true });
                                }}
                            >
                                {listPanel && (
                                    <>
                                        <Panel
                                            id="list-panel"
                                            defaultSize="20vh"
                                            minSize="10vh"
                                            maxSize="40vh"
                                            className="overflow-hidden"
                                        >
                                            {listPanel}
                                        </Panel>
                                        <ResizeHandle />
                                    </>
                                )}
                                <Panel
                                    id="main-content-panel"
                                    minSize="30vh"
                                    className="overflow-scroll"
                                    defaultSize="90%"
                                >
                                    <Box height="100%">
                                        <VStack gap="space-4" height="100%">
                                            <Suspense>
                                                <Outlet />
                                            </Suspense>
                                        </VStack>
                                    </Box>
                                </Panel>
                            </Group>
                        )}
                    </Panel>
                    {isOpen && <ResizeHandle />}
                    <MeldingPanel />
                </Group>
            </HStack>
        </VStack>
    );
}
