import { lazy, Suspense, useEffect, useState } from 'react';
import { PatientBrief } from './PatientBrief';

const AnatomyStudioHome = lazy(() => import('./page'));

type AppView = 'brief' | 'atlas';

const ATLAS_DEEP_LINK_KEYS = [
  'body',
  'course',
  'practical',
  'compare',
  'structure',
  'spotter',
  'model',
  'lab',
  'block',
  'track',
];

function initialView(): AppView {
  const params = new URLSearchParams(location.search);
  const explicit = params.get('view');
  if (explicit === 'atlas') return 'atlas';
  if (explicit === 'brief') return 'brief';
  if (ATLAS_DEEP_LINK_KEYS.some((key) => params.has(key))) return 'atlas';
  return 'brief';
}

export function AppShell() {
  const [view, setView] = useState<AppView>(initialView);

  useEffect(() => {
    const onPopState = () => setView(initialView());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function switchView(next: AppView) {
    setView(next);
    const url = new URL(location.href);
    url.searchParams.set('view', next);
    history.replaceState(null, '', url);
  }

  if (view === 'atlas') {
    return (
      <Suspense fallback={null}>
        <AnatomyStudioHome onOpenPatientBrief={() => switchView('brief')} />
      </Suspense>
    );
  }

  return <PatientBrief onOpenAtlas={() => switchView('atlas')} />;
}
