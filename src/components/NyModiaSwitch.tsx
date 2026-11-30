import { Box, Switch, Tooltip } from '@navikt/ds-react';
import { useAtom } from 'jotai';
import { forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import { nyModiaAtom } from 'src/components/NyModia';
import { trackToggleNyModia } from 'src/utils/analytics';
import { FeatureToggles } from './featureToggle/toggleIDs';
import useFeatureToggle from './featureToggle/useFeatureToggle';

export const NyModiaSwitch = forwardRef<HTMLDivElement>((_props, ref) => {
    const { isOn } = useFeatureToggle(FeatureToggles.NyModiaKnapp);
    const { isOn: deaktiverGammelModia } = useFeatureToggle(FeatureToggles.DeaktiverGammelModia);
    const [nyModia, setNyModia] = useAtom(nyModiaAtom);
    const gammelModiaDeaktivert = deaktiverGammelModia && nyModia;

    const [isChecked, setIsChecked] = useState(nyModia);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        if (gammelModiaDeaktivert) setIsChecked(nyModia);
        return () => {
            if (timerRef.current !== null) clearTimeout(timerRef.current);
        };
    }, [gammelModiaDeaktivert, nyModia]);

    const handleClick = useCallback(() => {
        if (gammelModiaDeaktivert) return;
        const switchingTo = !nyModia;
        setIsChecked(switchingTo);
        if (timerRef.current !== null) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
            setNyModia(switchingTo);
            trackToggleNyModia(switchingTo);
        }, 200);
    }, [setNyModia, nyModia, gammelModiaDeaktivert]);

    if (!isOn) return;

    const versjonsvalg = (
        <div
            ref={ref}
            role="menuitem"
            tabIndex={0}
            aria-label="Ny Modia"
            aria-disabled={gammelModiaDeaktivert || undefined}
            onKeyDown={(event) => {
                if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
                event.preventDefault();
                event.stopPropagation();
                handleClick();
            }}
        >
            <Switch
                size="medium"
                tabIndex={-1}
                title={`Bytt til ${nyModia ? 'gammel' : 'ny'} Modia`}
                checked={isChecked}
                disabled={gammelModiaDeaktivert}
                onChange={handleClick}
            >
                Ny Modia
            </Switch>
        </div>
    );

    return (
        <Box.New paddingInline="space-8">
            {gammelModiaDeaktivert ? (
                <Tooltip content="Gamle Modia er faset ut." describesChild>
                    {versjonsvalg}
                </Tooltip>
            ) : (
                versjonsvalg
            )}
        </Box.New>
    );
});
