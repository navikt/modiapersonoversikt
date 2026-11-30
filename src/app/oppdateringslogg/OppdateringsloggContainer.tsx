import { Modal } from '@navikt/ds-react';
import type * as React from 'react';
import { useCallback, useEffect, useState } from 'react';
import useListener from '../../utils/hooks/use-listener';
import useWaitForElement from '../../utils/hooks/use-wait-for-element';
import { lagOppdateringsloggConfig } from './config/config';
import Oppdateringslogg from './Oppdateringslogg';
import useSisteLestOppdateringLogg from './useSisteLestOppdateringLogg';

export const DecoratorButtonId = 'oppdateringslogg';
// setTimeout støtter maks 2^31 - 1 millisekunder (ca. 24,9 dager). Større verdier kan utløse timeren med en gang.
const MAX_TIMEOUT_DELAY = 2_147_483_647;

export interface OppdateringsloggInnslag {
    id: number;
    tittel: string;
    dato: Date;
    aktiv: boolean;
    ingress: React.ReactNode;
    beskrivelse: React.ReactNode;
    src?: string;
}

function harUleste(sistLesteId: number, oppdateringslogg: OppdateringsloggInnslag[]): boolean {
    return oppdateringslogg.some((innslag) => innslag.id > sistLesteId);
}

function useHoldUlestIndikatorOppdatert(
    element: HTMLElement | null,
    sistLesteId: number,
    oppdateringslogg: OppdateringsloggInnslag[]
) {
    useEffect(() => {
        if (element != null) {
            const ulest = harUleste(sistLesteId, oppdateringslogg);
            element.classList.remove('oppdateringslogg--uleste');
            if (ulest) {
                element.classList.add('oppdateringslogg--uleste');
                element.setAttribute('title', 'Oppdateringslogg (du har en eller flere uleste logginnslag)');
            } else {
                element.setAttribute('title', 'Oppdateringslogg');
            }
        }
    }, [element, sistLesteId, oppdateringslogg]);
}

function OppdateringsloggContainer() {
    const now = Date.now();
    const allInnslag = lagOppdateringsloggConfig();
    const oppdateringslogg: OppdateringsloggInnslag[] = allInnslag.filter(
        (innslag) => innslag.aktiv && innslag.dato.getTime() <= now
    );
    let nestePublisering: number | null = null;
    for (const innslag of allInnslag) {
        const publiseringstid = innslag.dato.getTime();
        if (
            innslag.aktiv &&
            publiseringstid > now &&
            (nestePublisering === null || publiseringstid < nestePublisering)
        ) {
            nestePublisering = publiseringstid;
        }
    }

    const [apen, settApen] = useState(false);
    const [openKey, settOpenKey] = useState(0);
    const [timerOppdatering, settTimerOppdatering] = useState(0);
    const [sistLesteId, settSistLesteId] = useSisteLestOppdateringLogg();
    const element = useWaitForElement(`#${DecoratorButtonId}`);

    useEffect(() => {
        if (nestePublisering === null) return;

        // Timeren utløser en ny render som oppdaterer innslag og ulestvarsel uten å laste siden på nytt.
        // Er publiseringen mer enn 24,9 dager unna, beregner vi gjenværende ventetid når timeren utløses.
        const forsinkelse = Math.min(Math.max(0, nestePublisering - Date.now()), MAX_TIMEOUT_DELAY);
        const timeoutId = window.setTimeout(() => settTimerOppdatering(timerOppdatering + 1), forsinkelse);
        return () => window.clearTimeout(timeoutId);
    }, [nestePublisering, timerOppdatering]);

    const aapne = useCallback(() => {
        const nyesteId = Math.max(-1, ...oppdateringslogg.map((innslag) => innslag.id));
        settSistLesteId(nyesteId);
        settOpenKey((k) => k + 1);
        settApen(true);
    }, [oppdateringslogg, settSistLesteId]);

    useListener(`#${DecoratorButtonId}`, 'click', aapne, document.querySelector('internarbeidsflate-decorator'));
    useHoldUlestIndikatorOppdatert(element, sistLesteId, oppdateringslogg);

    return (
        <Modal
            open={apen}
            onClose={() => settApen(false)}
            className={apen ? 'w-[1100px] max-w-[95vw]' : undefined}
            aria-label="Oppdateringslogg"
        >
            <Modal.Header className="pb-0" />
            <Modal.Body className="h-[700px] p-0">
                <Oppdateringslogg key={openKey} oppdateringslogg={oppdateringslogg} />
            </Modal.Body>
        </Modal>
    );
}

export default OppdateringsloggContainer;
