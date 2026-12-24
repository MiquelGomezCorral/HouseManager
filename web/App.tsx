// The frame around every tab: the header, the notices and the current tab.
import { useEffect } from 'react';
import { Banner } from '@/web/components/Banner.tsx';
import { Header } from '@/web/components/Header.tsx';
import { useAppState } from '@/web/functions/api.ts';
import { useRoute } from '@/web/functions/useRoute.ts';

export function App() {
  const { tab, path } = useRoute();
  const { state, unreachable, now } = useAppState();

  useEffect(() => {
    document.title = `${tab.label} · HouseManager`;
  }, [tab]);

  return (
    <>
      <Header tab={tab} onPage={path.length > 0} about={state?.about} />
      <main className="mx-auto w-full max-w-page px-5 pt-4.5 pb-14 max-sm:px-3.5">
        {(unreachable || Boolean(state?.banners.length)) && (
          <div className="mb-3 grid gap-2">
            {unreachable && (
              <Banner>{state ? 'Server unreachable. Showing the last data.' : 'Server unreachable.'}</Banner>
            )}
            {state?.banners.map((text) => (
              <Banner key={text}>{text}</Banner>
            ))}
          </div>
        )}
        <tab.View state={state} unreachable={unreachable} now={now} path={path} />
      </main>
    </>
  );
}
