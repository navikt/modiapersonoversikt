import { getEnvFromHost } from 'src/utils/environment';

let innlasting: Promise<boolean> | undefined;

export function lastSkjema(): Promise<boolean> {
    if (customElements.get('midlertidig-tilgang-skjema')) return Promise.resolve(true);
    if (innlasting) return innlasting;

    innlasting = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        const stage = getEnvFromHost() === 'prod' ? 'prod' : 'dev';
        script.type = 'module';
        script.src = `https://cdn.nav.no/personoversikt/midlertidig-tilgang-skjema/${stage}/0.1.3/midlertidig-tilgang-skjema.wc.js`;

        const fullfor = (error?: Error) => {
            clearTimeout(timeout);
            script.onload = null;
            script.onerror = null;
            if (error) {
                script.remove();
                reject(error);
            } else {
                resolve(true);
            }
        };
        const timeout = setTimeout(() => fullfor(new Error('Tidsavbrudd ved lasting av tilgangsskjema')), 15000);
        script.onerror = () => fullfor(new Error('Kunne ikke laste tilgangsskjema fra CDN'));
        script.onload = () => {
            fullfor(
                customElements.get('midlertidig-tilgang-skjema')
                    ? undefined
                    : new Error('Tilgangsskjemaet ble ikke registrert')
            );
        };
        document.head.append(script);
    });
    return innlasting;
}
