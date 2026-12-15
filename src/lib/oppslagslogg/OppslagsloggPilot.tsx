import { createContext, type PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react';
import { getEnvFromHost } from 'src/utils/environment';
import {
    type Oppslagshandling,
    opprettOppslagsregistrering,
    opprettPilottransport,
    type RegistrerOppslag
} from './pilot';

const PilotContext = createContext<RegistrerOppslag | undefined>(undefined);

type PilotProps = PropsWithChildren<{ personKey: string | undefined; vedPersonoppslag?: () => boolean }>;

export const OppslagsloggPilot = ({ children, personKey, vedPersonoppslag }: PilotProps) => {
    const [send] = useState(() => (getEnvFromHost() === 'q2' ? opprettPilottransport() : undefined));
    const registrer = useMemo(
        () => (send && personKey ? opprettOppslagsregistrering(send, vedPersonoppslag?.()) : undefined),
        [personKey, send, vedPersonoppslag]
    );

    return <PilotContext.Provider value={registrer}>{children}</PilotContext.Provider>;
};

export const useRegistrerOppslag = () => useContext(PilotContext);

export function useOppslagsloggkandidat(handling: Oppslagshandling | undefined, visteNokler: readonly string[]) {
    const registrer = useRegistrerOppslag();

    useEffect(() => {
        if (handling && visteNokler.length) registrer?.(handling, visteNokler);
    }, [handling, registrer, visteNokler]);
}
