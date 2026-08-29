import { MainApp } from '@/components/main-app';
import { RoundProvider } from '@/context/round-context';

/**
 * The whole app is behind auth and reads localStorage, so there is nothing
 * useful to prerender. Rendering on request also means `npm run build`
 * succeeds on a fresh clone with no environment variables set.
 */
export const dynamic = 'force-dynamic';

export default function Home() {
  return (
    <RoundProvider>
      <MainApp />
    </RoundProvider>
  );
}
