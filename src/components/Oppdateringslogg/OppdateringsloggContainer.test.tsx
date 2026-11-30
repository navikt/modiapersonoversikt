import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OppdateringsloggInnslag } from './OppdateringsloggContainer';
import OppdateringsloggContainer, { DecoratorButtonId } from './OppdateringsloggContainer';

const testState = vi.hoisted(() => ({
    config: [] as OppdateringsloggInnslag[],
    sistLesteId: -1,
    lagredeIder: [] as number[]
}));

vi.mock('./config/config', () => ({
    lagOppdateringsloggConfig: () => testState.config
}));

vi.mock('./useSisteLestOppdateringLogg', () => ({
    default: () => [testState.sistLesteId, (id: number) => testState.lagredeIder.push(id)]
}));

vi.mock('../../utils/hooks/use-wait-for-element', () => ({
    default: (selector: string) => document.querySelector<HTMLElement>(selector)
}));

function innslag(id: number, tittel: string, dato: Date, aktiv = true): OppdateringsloggInnslag {
    return {
        id,
        tittel,
        dato,
        aktiv,
        ingress: <span>{tittel}</span>,
        beskrivelse: <span>Beskrivelse</span>
    };
}

function lagBjelleknapp(): HTMLButtonElement {
    const knapp = document.createElement('button');
    knapp.id = DecoratorButtonId;
    knapp.textContent = 'Oppdateringslogg';
    document.body.append(knapp);
    return knapp;
}

describe('OppdateringsloggContainer', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-11-30T23:59:59+01:00'));
        testState.config = [
            innslag(48, 'Eldre publisert oppdatering', new Date('2026-11-20T12:00:00+01:00')),
            innslag(49, 'Siste publiserte oppdatering', new Date('2026-11-25T12:00:00+01:00')),
            innslag(50, 'Publiseres ved midnatt', new Date('2026-12-01T00:00:00+01:00')),
            innslag(100, 'Inaktiv oppdatering', new Date('2026-12-01T00:00:00+01:00'), false)
        ];
        testState.sistLesteId = 49;
        testState.lagredeIder = [];
    });

    afterEach(() => {
        cleanup();
        document.getElementById(DecoratorButtonId)?.remove();
        vi.useRealTimers();
    });

    it('viser framtidige innslag ved publisering, og teller bare publiserte innslag som lest', () => {
        const bjelle = lagBjelleknapp();
        render(<OppdateringsloggContainer />);

        expect(bjelle).not.toHaveClass('oppdateringslogg--uleste');
        expect(bjelle).toHaveAttribute('title', 'Oppdateringslogg');

        fireEvent.click(bjelle);
        expect(testState.lagredeIder).toEqual([49]);
        expect(screen.getByRole('button', { name: /Siste publiserte oppdatering/ })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Publiseres ved midnatt/ })).not.toBeInTheDocument();

        act(() => vi.advanceTimersByTime(1_000));

        expect(bjelle).toHaveClass('oppdateringslogg--uleste');
        expect(screen.getByRole('button', { name: /Publiseres ved midnatt/ })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Inaktiv oppdatering/ })).not.toBeInTheDocument();
        expect(testState.lagredeIder).toEqual([49]);
    });

    it('venter med svært framtidige innslag, deler opp timeren og rydder den ved unmount', () => {
        testState.config = [innslag(500, 'Langt fram i tid', new Date('9999-12-31T23:59:59+01:00'))];
        const bjelle = lagBjelleknapp();
        const { unmount } = render(<OppdateringsloggContainer />);

        expect(bjelle).not.toHaveClass('oppdateringslogg--uleste');
        expect(vi.getTimerCount()).toBe(1);

        act(() => vi.advanceTimersByTime(2_147_483_647));

        expect(bjelle).not.toHaveClass('oppdateringslogg--uleste');
        expect(vi.getTimerCount()).toBe(1);

        unmount();
        expect(vi.getTimerCount()).toBe(0);
    });
});
