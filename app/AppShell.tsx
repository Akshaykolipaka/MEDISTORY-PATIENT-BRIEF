import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import type { Sex } from './anatomy';
import { readSexFromSearch } from './patient-brief-data';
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
  const [body, setBody] = useState<Sex>(() => readSexFromSearch(location.search));

  useEffect(() => {
    const onPopState = () => {
      setView(initialView());
      setBody(readSexFromSearch(location.search));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const switchView = useCallback(
    (next: AppView) => {
      setView(next);
      const url = new URL(location.href);
      url.searchParams.set('view', next);
      url.searchParams.set('body', body);
      history.replaceState(null, '', url);
    },
    [body],
  );

  const switchBriefBody = useCallback(
    (next: Sex) => {
      if (next === body) return;
      setBody(next);
      const url = new URL(location.href);
      url.searchParams.set('view', 'brief');
      url.searchParams.set('body', next);
      history.pushState({ view: 'brief', body: next }, '', url);
    },
    [body],
  );

  const syncStudioBody = useCallback((next: Sex) => {
    setBody(next);
  }, []);

  if (view === 'atlas') {
    return (
      <Suspense fallback={null}>
        <AnatomyStudioHome
          initialBody={body}
          onBodyChange={syncStudioBody}
          onOpenPatientBrief={() => switchView('brief')}
        />
      </Suspense>
    );
  }

  return (
    <PatientBrief
      body={body}
      onBodyChange={switchBriefBody}
      onOpenAtlas={() => switchView('atlas')}
    />
  );
}
