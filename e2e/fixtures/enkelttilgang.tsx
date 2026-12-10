import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createRoot } from 'react-dom/client';
import { Enkelttilgang } from '../../src/components/Enkelttilgang';
import '../../src/index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Testens rot-element mangler');

createRoot(root).render(
    <QueryClientProvider client={new QueryClient()}>
        <Enkelttilgang brukerId="00000000001" />
    </QueryClientProvider>
);
