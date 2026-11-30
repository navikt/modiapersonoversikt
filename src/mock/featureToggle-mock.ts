import { FeatureToggles } from '../components/featureToggle/toggleIDs';
import type { FeatureToggleResponse } from '../models/featureToggle';

export function mockFeatureToggle(toggleId: FeatureToggles): FeatureToggleResponse {
    switch (toggleId) {
        case FeatureToggles.DeaktiverGammelModia:
            return true;
        case FeatureToggles.JournalforUtenSvar:
            return true;
        case FeatureToggles.NyModiaKnapp:
            return true;
        case FeatureToggles.DeaktiverGammelModia:
            return false;
        case FeatureToggles.InfotrygdSykepenger:
            return true;
        case FeatureToggles.NyOversiktDesign:
            return true;
        case FeatureToggles.NyttDokumentTemaFilter:
            return true;
        default:
            return Math.random() > 0.5;
    }
}
