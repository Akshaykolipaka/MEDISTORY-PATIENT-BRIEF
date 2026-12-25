import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  Crosshair,
  Eye,
  EyeOff,
  Focus,
  Hand,
  Layers3,
  Maximize2,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  RotateCw,
  ScanLine,
  Sun,
  X,
} from 'lucide-react';
import './patient-brief.css';
import AnatomyScene from './scene';
import { ModelProgress, useModel } from './model-resource';
import { BrandMark } from './BrandMark';
import { IconButton, SystemGlyph, ViewCube } from './controls';
import { Picker } from './Picker';
import {
  defaultVisible,
  edition,
  explanation,
  systemName,
  type Atlas,
  type CameraCommand,
  type Concept,
  type Part,
  type SceneState,
  type Sex,
  type SystemId,
  type View,
} from './anatomy';
import { displayName } from './discovery';
import { resolveGroup } from './dissection';
import { cubeRotation } from './scene-math';
import { initial, readLocal, writeLocal } from './studio';
import { SYSTEM_SPREAD } from './explosion-layout';
import {
  ATTENTION_LABELS,
  CARDIOVASCULAR_SYSTEMS,
  DEFAULT_TIMELINE_END,
  DEFAULT_TIMELINE_START,
  DEMO_CLINICAL_FINDINGS,
  DEMO_TIMELINE_EVENTS,
  EVENT_KIND_LABELS,
  SEVERITY_LABELS,
  formatClinicalDate,
  getDemoPatient,
  getDemoRegionNotes,
  getOrderedSystems,
  readSexFromSearch,
  reconcileSelectionForSystems,
  resolveConditionHighlights,
  resolveFindingTarget,
  type ClinicalEvent,
  type ClinicalFinding,
} from './patient-brief-data';

const briefAtlasCache = new Map<string, Atlas>();

interface PatientBriefProps {
  onOpenAtlas: () => void;
  body?: Sex;
  onBodyChange?: (sex: Sex) => void;
}

export function PatientBrief({ onOpenAtlas, body, onBodyChange }: PatientBriefProps) {
  const [localSex, setLocalSex] = useState<Sex>(() => readSexFromSearch(location.search));
  const sex: Sex = body ?? localSex;
  const patient = getDemoPatient(sex);
  const regionNotes = useMemo(() => getDemoRegionNotes(sex), [sex]);

  const [dark, setDark] = useState(() => readLocal('dark', false));
  const [reload, setReload] = useState(0);
  const [scene, setScene] = useState<SceneState>(() => initial(sex));
  const [selectedConcept, setSelectedConcept] = useState<Concept | null>(null);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const [showLayers, setShowLayers] = useState(false);
  const [showConditions, setShowConditions] = useState(true);
  const [disabledFindingIds, setDisabledFindingIds] = useState<string[]>([]);
  const [activeFindingId, setActiveFindingId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState(DEFAULT_TIMELINE_START);
  const [endDate, setEndDate] = useState(DEFAULT_TIMELINE_END);
  const [activeEventId, setActiveEventId] = useState<string | null>(null);

  const counter = useRef(1);
  const cubeRef = useRef<HTMLDivElement | null>(null);
  const inspectorBodyRef = useRef<HTMLDivElement | null>(null);
  const prevSexRef = useRef<Sex>(sex);

  useEffect(() => {
    if (body !== undefined) return;
    const onPopState = () => setLocalSex(readSexFromSearch(location.search));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [body]);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    writeLocal('dark', dark);
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = dark ? '#181c20' : '#f3f5f7';
  }, [dark]);

  function resetSexDependentState(nextSex: Sex) {
    setScene(initial(nextSex));
    setSelectedConcept(null);
    setSelectedPartId(null);
    setActiveFindingId(null);
    setDisabledFindingIds([]);
    setActiveEventId(null);
    setShowLayers(false);
    setShowConditions(true);
    setError('');
    if (inspectorBodyRef.current) inspectorBodyRef.current.scrollTop = 0;
  }

  function handleSwitchPatient(nextSex: Sex) {
    if (nextSex === sex) return;
    resetSexDependentState(nextSex);
    if (onBodyChange) {
      onBodyChange(nextSex);
    } else {
      setLocalSex(nextSex);
      const url = new URL(location.href);
      url.searchParams.set('view', 'brief');
      url.searchParams.set('body', nextSex);
      history.pushState({ view: 'brief', body: nextSex }, '', url);
    }
  }

  const { atlas: loadedAtlas, error, setError, progress } = useModel(
    briefAtlasCache,
    `brief-${sex}`,
    edition(sex).manifest,
    reload,
  );

  // Guard so a previously loaded atlas never pairs with the opposite sex's scene or highlights.
  const atlas = useMemo(() => {
    if (!loadedAtlas) return null;
    return (loadedAtlas.sex ?? 'male') === sex ? loadedAtlas : null;
  }, [loadedAtlas, sex]);

  useEffect(() => {
    if (prevSexRef.current === sex) return;
    prevSexRef.current = sex;
    resetSexDependentState(sex);
  }, [sex]);

  const partMap = useMemo(() => {
    const map = new Map<string, Part>();
    if (atlas) {
      for (const part of atlas.parts) map.set(part.id, part);
    }
    return map;
  }, [atlas]);

  const orderedSystems = useMemo(() => getOrderedSystems(atlas), [atlas]);
  const coreSystems = useMemo(
    () => orderedSystems.filter((sys) => !sys.isDatasetExtra),
    [orderedSystems],
  );
  const extraSystems = useMemo(
    () => orderedSystems.filter((sys) => sys.isDatasetExtra),
    [orderedSystems],
  );

  const availableCardioSystems = useMemo(
    () => orderedSystems.filter((sys) => CARDIOVASCULAR_SYSTEMS.includes(sys.id)).map((sys) => sys.id),
    [orderedSystems],
  );
  const cardioAllOn =
    availableCardioSystems.length > 0 &&
    availableCardioSystems.every((id) => scene.visible.includes(id));
  const cardioSomeOn = availableCardioSystems.some((id) => scene.visible.includes(id));

  const activeSystemCount = useMemo(
    () => orderedSystems.filter((sys) => scene.visible.includes(sys.id)).length,
    [orderedSystems, scene.visible],
  );

  const systemStatusText = useMemo(() => {
    if (!orderedSystems.length) return '';
    if (activeSystemCount === 0) return 'All systems hidden';
    if (activeSystemCount === orderedSystems.length) return 'All systems visible';
    if (activeSystemCount === 1) {
      const only = orderedSystems.find((sys) => scene.visible.includes(sys.id));
      return only ? `${only.name} only` : '1 system visible';
    }
    return `${activeSystemCount} of ${orderedSystems.length} visible`;
  }, [orderedSystems, activeSystemCount, scene.visible]);

  const activeFindings = useMemo(() => {
    if (!showConditions) return [];
    const disabled = new Set(disabledFindingIds);
    return DEMO_CLINICAL_FINDINGS.filter((f) => !disabled.has(f.id));
  }, [showConditions, disabledFindingIds]);

  const conditionHighlights = useMemo(() => {
    if (!atlas || !activeFindings.length) return undefined;
    const resolved = resolveConditionHighlights(atlas, activeFindings);
    return Object.keys(resolved).length ? resolved : undefined;
  }, [atlas, activeFindings]);

  const findingTargets = useMemo(() => {
    const map = new Map<string, ReturnType<typeof resolveFindingTarget>>();
    for (const finding of DEMO_CLINICAL_FINDINGS) {
      map.set(finding.id, resolveFindingTarget(atlas, finding));
    }
    return map;
  }, [atlas]);

  const filteredEvents = useMemo(() => {
    return DEMO_TIMELINE_EVENTS.filter((event) => {
      if (startDate && event.date < startDate) return false;
      if (endDate && event.date > endDate) return false;
      return true;
    }).sort((a, b) => a.date.localeCompare(b.date));
  }, [startDate, endDate]);

  const activeEvent: ClinicalEvent | null = useMemo(() => {
    if (!activeEventId) return null;
    return filteredEvents.find((event) => event.id === activeEventId) ?? null;
  }, [activeEventId, filteredEvents]);

  const selectedPart = useMemo(() => {
    if (!selectedPartId) return null;
    return partMap.get(selectedPartId) ?? null;
  }, [selectedPartId, partMap]);

  const primaryPart = useMemo(() => {
    if (selectedPart) return selectedPart;
    if (!selectedConcept) return null;
    return partMap.get(selectedConcept.elements[0]) ?? null;
  }, [selectedPart, selectedConcept, partMap]);

  const selectedFindings = useMemo(() => {
    if (!selectedConcept && !selectedPartId) return [];
    const selectedSet = new Set(scene.selected);
    if (selectedPartId) selectedSet.add(selectedPartId);
    return DEMO_CLINICAL_FINDINGS.filter((finding) => {
      const target = findingTargets.get(finding.id);
      if (!target) return false;
      if (selectedConcept && target.concept.id === selectedConcept.id) return true;
      return target.ids.some((id) => selectedSet.has(id));
    });
  }, [selectedConcept, selectedPartId, scene.selected, findingTargets]);

  const demoRegionNote = useMemo(() => {
    if (!selectedConcept && !selectedPart) return null;
    return (
      (selectedConcept ? regionNotes.find((note) => note.conceptId === selectedConcept.id) : null) ??
      (selectedPart ? regionNotes.find((note) => note.conceptId === selectedPart.conceptId) : null) ??
      (primaryPart ? regionNotes.find((note) => note.conceptId === primaryPart.conceptId) : null) ??
      null
    );
  }, [regionNotes, selectedConcept, selectedPart, primaryPart]);

  useEffect(() => {
    if ((selectedConcept || selectedPartId) && inspectorBodyRef.current) {
      inspectorBodyRef.current.scrollTop = 0;
    }
  }, [selectedConcept, selectedPartId]);

  const visiblePartIds = useMemo(() => {
    if (!atlas) return new Set<string>();
    const visibleSystems = new Set(scene.visible);
    const hidden = new Set(scene.hidden);
    const ids = new Set<string>();
    for (const part of atlas.parts) {
      if (visibleSystems.has(part.system) && !hidden.has(part.id)) {
        ids.add(part.id);
      }
    }
    return ids;
  }, [atlas, scene.visible, scene.hidden]);

  const hiddenCount = scene.hidden?.length ?? 0;

  function syncCube(x: number, y: number, z: number) {
    const { pitch, yaw } = cubeRotation(x, y, z);
    if (!cubeRef.current) return;
    cubeRef.current.style.transform = `rotateX(${pitch}rad) rotateY(${yaw}rad)`;
    const facing = [0, 90, 180, -90].map((a) => Math.cos((a * Math.PI) / 180 + yaw) * Math.cos(pitch));
    facing.push(-Math.sin(pitch), Math.sin(pitch));
    Array.from(cubeRef.current.children).forEach((face, i) => {
      if (face instanceof HTMLElement) face.style.visibility = facing[i] > 0.12 ? '' : 'hidden';
    });
  }

  function runCamera(type: CameraCommand) {
    const key = counter.current++;
    setScene((s) => ({ ...s, rotate: false, command: { key, type } }));
  }

  function handleView(view: View, angle?: number) {
    setScene((s) => ({ ...s, view, angle, rotate: false, reset: s.reset + 1 }));
  }

  function applyVisibleSystems(nextVisible: SystemId[]) {
    const reconciled = reconcileSelectionForSystems(
      atlas,
      scene.selected,
      selectedConcept,
      selectedPartId,
      scene.focus,
      nextVisible,
      scene.hidden,
      scene.isolate,
      !!scene.ghost,
    );

    setSelectedConcept(reconciled.selectedConcept);
    setSelectedPartId(reconciled.selectedPartId);
    if (!reconciled.selectedConcept) setActiveFindingId(null);

    // Never touch scene.reset or scene.view here so camera position and zoom remain preserved.
    setScene((s) => ({
      ...s,
      visible: nextVisible,
      selected: reconciled.selectedIds,
      focus: reconciled.focusIds,
      isolate: reconciled.isolate,
      ghost: reconciled.ghost,
      rotate: false,
    }));
  }

  function handleSelectPart(partId: string) {
    if (!atlas) return;
    const part = partMap.get(partId) ?? atlas.parts.find((p) => p.id === partId);
    if (!part) return;
    const exactOnly = scene.isolate || scene.explode > 0;
    const group = exactOnly
      ? { concept: { id: part.conceptId, name: part.name, elements: [part.id] }, ids: [part.id] }
      : resolveGroup(atlas, partId, 'organ', visiblePartIds);
    const ids = group.ids.length ? group.ids : [part.id];
    const concept: Concept = group.concept.elements.length
      ? group.concept
      : { id: part.conceptId, name: part.name, elements: ids };
    setSelectedPartId(part.id);
    setSelectedConcept(concept);
    setActiveFindingId(null);
    setScene((s) => ({ ...s, selected: ids, rotate: false }));
  }

  function handleSelectFinding(finding: ClinicalFinding) {
    if (!atlas) return;
    const target = findingTargets.get(finding.id) ?? resolveFindingTarget(atlas, finding);
    if (!target) return;

    // Ensure only the finding's primary system is enabled if currently hidden,
    // without unexpectedly enabling unrelated body-wide systems.
    const nextVisible = scene.visible.includes(target.primarySystem)
      ? scene.visible
      : [...scene.visible, target.primarySystem];
    const targetSet = new Set(target.ids);
    const nextHidden = scene.hidden?.filter((id) => !targetSet.has(id));

    setDisabledFindingIds((prev) => prev.filter((id) => id !== finding.id));
    setActiveFindingId(finding.id);
    setSelectedPartId(target.ids[0]);
    setSelectedConcept(target.concept);
    if (finding.eventId) setActiveEventId(finding.eventId);

    setScene((s) => ({
      ...s,
      visible: nextVisible,
      hidden: nextHidden && nextHidden.length ? nextHidden : undefined,
      selected: target.ids,
      focus: target.ids,
      isolate: false,
      ghost: false,
      rotate: false,
      reset: s.reset + 1,
    }));
  }

  function toggleFindingVisibility(findingId: string) {
    setDisabledFindingIds((prev) =>
      prev.includes(findingId) ? prev.filter((id) => id !== findingId) : [...prev, findingId],
    );
  }

  function clearSelection() {
    setSelectedPartId(null);
    setSelectedConcept(null);
    setActiveFindingId(null);
    setScene((s) => ({
      ...s,
      selected: [],
      isolate: false,
      ghost: false,
      focus: undefined,
    }));
  }

  function toggleIsolate() {
    if (!selectedConcept) return;
    setScene((s) => ({
      ...s,
      isolate: !s.isolate,
      ghost: false,
      focus: s.isolate ? s.selected : undefined,
      rotate: false,
      reset: s.reset + 1,
    }));
  }

  function toggleGhost() {
    if (!selectedConcept || scene.isolate) return;
    setScene((s) => ({ ...s, ghost: !s.ghost }));
  }

  function focusSelected() {
    if (!selectedConcept || !scene.selected.length) return;
    setScene((s) => ({
      ...s,
      focus: s.selected,
      rotate: false,
      reset: s.reset + 1,
    }));
  }

  function hideSelected() {
    if (!selectedConcept) return;
    const toHide = scene.selected.length ? scene.selected : selectedConcept.elements;
    setSelectedPartId(null);
    setSelectedConcept(null);
    setActiveFindingId(null);
    setScene((s) => ({
      ...s,
      hidden: Array.from(new Set([...(s.hidden ?? []), ...toHide])),
      selected: [],
      isolate: false,
      ghost: false,
      focus: undefined,
    }));
  }

  function restoreHidden() {
    setScene((s) => ({ ...s, hidden: undefined }));
  }

  function toggleSystem(id: SystemId) {
    const has = scene.visible.includes(id);
    const nextVisible = has ? scene.visible.filter((sys) => sys !== id) : [...scene.visible, id];
    applyVisibleSystems(nextVisible);
  }

  function soloSystem(id: SystemId) {
    const isAlreadySolo =
      scene.visible.length === 1 && scene.visible[0] === id;
    if (isAlreadySolo) {
      const defaults = defaultVisible(sex).filter((sysId) =>
        orderedSystems.some((sys) => sys.id === sysId),
      );
      applyVisibleSystems(defaults);
    } else {
      applyVisibleSystems([id]);
    }
  }

  function toggleCardiovascular() {
    if (!availableCardioSystems.length) return;
    const cardioSet = new Set<SystemId>(availableCardioSystems);
    const nextVisible = cardioAllOn
      ? scene.visible.filter((id) => !cardioSet.has(id))
      : Array.from(new Set([...scene.visible, ...availableCardioSystems]));
    applyVisibleSystems(nextVisible);
  }

  const showAllTargetSystems = useMemo(
    () => orderedSystems.filter((sys) => sys.id !== 'pregnancy').map((sys) => sys.id),
    [orderedSystems],
  );
  const allStandardVisible =
    showAllTargetSystems.length > 0 &&
    showAllTargetSystems.every((id) => scene.visible.includes(id));

  function showAllSystems() {
    applyVisibleSystems(showAllTargetSystems);
  }

  function hideAllSystems() {
    applyVisibleSystems([]);
  }

  function toggleSpread() {
    setScene((s) => {
      const expanding = s.explode === 0;
      return {
        ...s,
        explode: expanding ? SYSTEM_SPREAD : 0,
        dissection: expanding,
        spreadBy: 'system',
        isolate: false,
        ghost: false,
        rotate: false,
        pan: false,
        focus: undefined,
        offsets: expanding ? s.offsets : undefined,
      };
    });
  }

  function resetAll() {
    setSelectedPartId(null);
    setSelectedConcept(null);
    setActiveFindingId(null);
    setShowLayers(false);
    setShowConditions(true);
    setDisabledFindingIds([]);
    setScene({
      ...initial(sex),
      visible: defaultVisible(sex),
      reset: scene.reset + 1,
    });
  }

  function resetDateRange() {
    setStartDate(DEFAULT_TIMELINE_START);
    setEndDate(DEFAULT_TIMELINE_END);
  }

  const framing = useMemo(() => ({ left: 0, right: 0, top: 40, bottom: 52 }), []);
  const anatomyDescription = primaryPart
    ? explanation(primaryPart.name, primaryPart.system, sex)
    : '';
  const visibleSelectedCount = scene.selected.length;
  const totalSelectedCount = selectedConcept?.elements.length ?? visibleSelectedCount;
  const isPartiallyVisible =
    !!selectedConcept && visibleSelectedCount > 0 && visibleSelectedCount < totalSelectedCount;

  return (
    <div className="pb-shell">
      {/* Zone 1: Top navigation bar */}
      <header className="pb-topbar">
        <div className="pb-brand">
          <BrandMark size={20} />
          <span>Medistory</span>
        </div>

        <nav className="pb-nav" aria-label="Workspace view">
          <button type="button" aria-pressed="true">
            Patient Brief
          </button>
          <button type="button" aria-pressed="false" onClick={onOpenAtlas}>
            Anatomy Studio
          </button>
        </nav>

        <div className="pb-top-actions">
          <button
            type="button"
            className="pb-top-btn"
            onClick={() => setDark((d) => !d)}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {dark ? <Sun /> : <Moon />}
            <span>{dark ? 'Light' : 'Dark'}</span>
          </button>
        </div>
      </header>

      {/* Zone 2: Patient profile header */}
      <section className="pb-patient-bar" aria-label="Patient profile">
        <div className="pb-patient-identity">
          <div className="pb-patient-name-row">
            <h1 className="pb-patient-name">{patient.name}</h1>
            <span className="pb-demo-note">Demonstration data · Fictional record</span>
          </div>
          <div className="pb-patient-sub">
            <span>{patient.department}</span>
            <span aria-hidden="true">·</span>
            <span>{patient.attending}</span>
            <span aria-hidden="true">·</span>
            <span>Updated {formatClinicalDate(patient.lastUpdated)}</span>
          </div>
        </div>

        <div className="pb-patient-meta">
          <div className="pb-meta-item">
            <span className="pb-meta-label">Patient ID</span>
            <span className="pb-meta-value is-mono">{patient.id}</span>
          </div>
          <div className="pb-meta-item">
            <span className="pb-meta-label">Age</span>
            <span className="pb-meta-value">{patient.age} yrs</span>
          </div>
          <div className="pb-meta-item">
            <span className="pb-meta-label">Gender</span>
            <span className="pb-meta-value">{patient.gender}</span>
          </div>
          <div className="pb-meta-item">
            <span className="pb-meta-label">Blood Group</span>
            <span className="pb-meta-value">{patient.bloodGroup}</span>
          </div>
        </div>

        <div className="pb-sex-switch" role="group" aria-label="Demo patient anatomy switch">
          <button
            type="button"
            className={sex === 'male' ? 'is-active' : undefined}
            aria-pressed={sex === 'male'}
            onClick={() => handleSwitchPatient('male')}
          >
            Male
          </button>
          <button
            type="button"
            className={sex === 'female' ? 'is-active' : undefined}
            aria-pressed={sex === 'female'}
            onClick={() => handleSwitchPatient('female')}
          >
            Female
          </button>
        </div>

        <div className="pb-allergy-banner" role="note" aria-label="Allergies">
          <AlertTriangle aria-hidden="true" />
          <span className="pb-allergy-label">Allergies:</span>
          <span className="pb-allergy-text">{patient.allergies.join(' · ')}</span>
        </div>
      </section>

      {/* Zone 3: Main split workspace */}
      <div className="pb-workspace">
        {/* Left: Existing Three.js AnatomyScene viewport */}
        <section className="pb-viewport" aria-label="Interactive 3D anatomy viewport">
          <div className="pb-viewport-caption">
            <span className="pb-viewport-title">Anatomical reference model</span>
            <span className="pb-viewport-hint">
              Drag to rotate · Scroll to zoom · Click a structure to inspect
            </span>
          </div>

          {atlas && !error && (
            <AnatomyScene
              key={`brief-${sex}-${reload}`}
              atlas={atlas}
              state={scene}
              conditionHighlights={conditionHighlights}
              progressivePicking={true}
              dark={dark}
              framing={framing}
              onDirection={syncCube}
              onSelect={handleSelectPart}
              onProgress={progress.update}
              onError={setError}
            />
          )}

          {atlas && !error && <ModelProgress progress={progress} streaming={true} />}

          {!atlas && !error && (
            <div className="pb-viewport-status">
              <ModelProgress progress={progress} />
            </div>
          )}

          {error && (
            <div className="pb-viewport-status">
              <div className="pb-error-card" role="alert">
                <h3>3D model unavailable</h3>
                <p>{error}</p>
                <button
                  type="button"
                  className="pb-btn-outline"
                  onClick={() => {
                    briefAtlasCache.delete(`brief-${sex}`);
                    setError('');
                    setReload((r) => r + 1);
                  }}
                >
                  Retry loading
                </button>
              </div>
            </div>
          )}

          {atlas && showConditions && activeFindings.length > 0 && (
            <div className="pb-severity-legend" role="note" aria-label="Clinical severity legend">
              <span className="pb-legend-item">
                <span className="pb-sev-dot is-high" aria-hidden="true" />
                <span>High</span>
              </span>
              <span className="pb-legend-item">
                <span className="pb-sev-dot is-moderate" aria-hidden="true" />
                <span>Moderate</span>
              </span>
              <span className="pb-legend-item">
                <span className="pb-sev-dot is-low" aria-hidden="true" />
                <span>Low / stable</span>
              </span>
              <span className="pb-legend-sep" aria-hidden="true" />
              <span className="pb-legend-item">
                <span className="pb-sev-dot is-selected" aria-hidden="true" />
                <span>Selected</span>
              </span>
            </div>
          )}

          <div className="pb-view-orientation">
            <ViewCube inner={cubeRef} onView={handleView} disabled={!atlas} />
            <div className="view-select">
              <Picker
                label="View orientation"
                value=""
                disabled={!atlas}
                onChange={(v) => {
                  if (v === 'right') handleView('side', -90);
                  else handleView(v as View);
                }}
                options={[
                  { value: '', label: 'Views', disabled: true },
                  { value: 'front', label: 'Anterior' },
                  { value: 'back', label: 'Posterior' },
                  { value: 'side', label: 'Left lateral' },
                  { value: 'right', label: 'Right lateral' },
                  { value: 'superior', label: 'Superior' },
                  { value: 'inferior', label: 'Inferior' },
                  { value: 'three-quarter', label: 'Three-quarter' },
                ]}
              />
              <ChevronDown aria-hidden="true" />
            </div>
          </div>

          {showLayers && atlas && (
            <div className="pb-layers-popover" role="region" aria-label="Body system visibility filter">
              <div className="pb-layers-head">
                <div className="pb-layers-title">
                  <h3>Body Systems</h3>
                  <span className="pb-layers-status">{systemStatusText}</span>
                </div>
                <IconButton title="Close systems filter" onClick={() => setShowLayers(false)}>
                  <X />
                </IconButton>
              </div>

              <div className="pb-layers-actions">
                <button
                  type="button"
                  className="pb-layers-quick-btn"
                  onClick={showAllSystems}
                  disabled={allStandardVisible && !scene.visible.includes('pregnancy')}
                >
                  Show All
                </button>
                <button
                  type="button"
                  className="pb-layers-quick-btn"
                  onClick={hideAllSystems}
                  disabled={activeSystemCount === 0}
                >
                  Hide All
                </button>
                {availableCardioSystems.length > 0 && (
                  <button
                    type="button"
                    className={`pb-layers-quick-btn is-group ${cardioAllOn ? 'is-on' : cardioSomeOn ? 'is-partial' : ''}`}
                    aria-pressed={cardioAllOn}
                    onClick={toggleCardiovascular}
                    title="Toggle Cardiac, Arterial, and Venous systems together"
                  >
                    Cardiovascular
                  </button>
                )}
              </div>

              <div className="pb-layers-body">
                {coreSystems.map((sys) => {
                  const active = scene.visible.includes(sys.id);
                  const isSolo = scene.visible.length === 1 && scene.visible[0] === sys.id;
                  return (
                    <div key={sys.id} className={`pb-layer-item ${active ? 'is-active' : ''}`}>
                      <button
                        type="button"
                        className="pb-layer-row"
                        aria-pressed={active}
                        onClick={() => toggleSystem(sys.id)}
                      >
                        <span className="pb-layer-left">
                          <SystemGlyph id={sys.id} />
                          <span>{sys.name}</span>
                        </span>
                        <span className="pb-layer-count">
                          {active ? sys.count : 'Off'}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="pb-layer-solo"
                        aria-pressed={isSolo}
                        aria-label={`Show only ${sys.name}`}
                        title={isSolo ? 'Restore default systems' : `Show only ${sys.name}`}
                        onClick={() => soloSystem(sys.id)}
                      >
                        Only
                      </button>
                    </div>
                  );
                })}

                {extraSystems.length > 0 && (
                  <>
                    <div className="pb-layers-group-label">Dataset-specific layers</div>
                    {extraSystems.map((sys) => {
                      const active = scene.visible.includes(sys.id);
                      const isSolo = scene.visible.length === 1 && scene.visible[0] === sys.id;
                      return (
                        <div key={sys.id} className="pb-layer-entry">
                          <div className={`pb-layer-item ${active ? 'is-active' : ''}`}>
                            <button
                              type="button"
                              className="pb-layer-row"
                              aria-pressed={active}
                              onClick={() => toggleSystem(sys.id)}
                            >
                              <span className="pb-layer-left">
                                <SystemGlyph id={sys.id} />
                                <span>{sys.name}</span>
                              </span>
                              <span className="pb-layer-count">
                                {active ? sys.count : 'Off'}
                              </span>
                            </button>
                            <button
                              type="button"
                              className="pb-layer-solo"
                              aria-pressed={isSolo}
                              aria-label={`Show only ${sys.name}`}
                              title={isSolo ? 'Restore default systems' : `Show only ${sys.name}`}
                              onClick={() => soloSystem(sys.id)}
                            >
                              Only
                            </button>
                          </div>
                          {sys.id === 'pregnancy' && (
                            <p className="pb-layer-note">
                              Separate pregnancy reference — positioned outside the non-pregnant abdomen.
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </>
                )}
              </div>

              <div className="pb-layers-foot">
                <div className="pb-layers-foot-row">
                  <span>Outer body surface</span>
                  <span>{Math.round((scene.skinOpacity ?? 0.09) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.85}
                  step={0.01}
                  value={scene.skinOpacity ?? 0.09}
                  aria-label="Outer body surface opacity"
                  onChange={(e) => {
                    const value = Number(e.target.value);
                    const nextVisible: SystemId[] =
                      value > 0 && !scene.visible.includes('integumentary')
                        ? [...scene.visible, 'integumentary']
                        : scene.visible;
                    setScene((s) => ({
                      ...s,
                      skinOpacity: value,
                      visible: nextVisible,
                    }));
                  }}
                />
              </div>
            </div>
          )}

          <nav className="pb-toolbar" aria-label="3D viewer controls">
            <IconButton title="Zoom in" onClick={() => runCamera('in')} disabled={!atlas}>
              <Plus />
            </IconButton>
            <IconButton title="Zoom out" onClick={() => runCamera('out')} disabled={!atlas}>
              <Minus />
            </IconButton>
            <IconButton title="Fit model to view" onClick={() => runCamera('fit')} disabled={!atlas}>
              <ScanLine />
            </IconButton>
            <span className="pb-tool-sep" aria-hidden="true" />
            <IconButton
              title="Pan view"
              active={!!scene.pan}
              onClick={() => setScene((s) => ({ ...s, pan: !s.pan, rotate: false }))}
              disabled={!atlas}
            >
              <Hand />
            </IconButton>
            <IconButton
              title="Auto-rotate"
              active={scene.rotate}
              onClick={() => setScene((s) => ({ ...s, rotate: !s.rotate, pan: false }))}
              disabled={!atlas}
            >
              <RotateCw />
            </IconButton>
            <span className="pb-tool-sep" aria-hidden="true" />
            <button
              type="button"
              className="pb-tool-text-btn"
              aria-pressed={showLayers}
              onClick={() => setShowLayers((open) => !open)}
              disabled={!atlas}
            >
              <Layers3 />
              <span>
                Systems
                {atlas ? ` · ${activeSystemCount}/${orderedSystems.length}` : ''}
              </span>
            </button>
            <button
              type="button"
              className="pb-tool-text-btn"
              aria-pressed={scene.explode > 0}
              onClick={toggleSpread}
              disabled={!atlas}
            >
              <Maximize2 />
              <span>{scene.explode > 0 ? 'Assemble' : 'Separate'}</span>
            </button>
            <IconButton title="Reset view and layers" onClick={resetAll} disabled={!atlas}>
              <RotateCcw />
            </IconButton>
          </nav>
        </section>

        {/* Right: Clinical Case Details Panel */}
        <aside className="pb-inspector" aria-label="Clinical case details">
          <div className="pb-inspector-head">
            <h2>Case Details</h2>
            {selectedConcept && (
              <button type="button" className="pb-btn-outline" onClick={clearSelection}>
                Clear selection
              </button>
            )}
          </div>

          <div className="pb-inspector-body" ref={inspectorBodyRef}>
            {hiddenCount > 0 && (
              <div className="pb-hidden-notice">
                <span>
                  {hiddenCount} hidden {hiddenCount === 1 ? 'structure' : 'structures'}
                </span>
                <button type="button" className="pb-btn-outline" onClick={restoreHidden}>
                  Restore
                </button>
              </div>
            )}

            {/* Stage 2: Clinical Findings list with master & per-finding toggles */}
            <section className="pb-findings-section" aria-label="Clinical condition highlights">
              <div className="pb-findings-head">
                <div className="pb-findings-title">
                  <h3>Clinical Findings</h3>
                  <span className="pb-findings-demo-tag">Fictional demo</span>
                </div>
                <button
                  type="button"
                  className="pb-master-toggle"
                  aria-pressed={showConditions}
                  onClick={() => setShowConditions((on) => !on)}
                >
                  {showConditions ? <Eye /> : <EyeOff />}
                  <span>{showConditions ? 'On' : 'Off'}</span>
                </button>
              </div>

              <div className="pb-findings-list" role="list">
                {DEMO_CLINICAL_FINDINGS.map((finding) => {
                  const target = findingTargets.get(finding.id);
                  const findingEnabled = showConditions && !disabledFindingIds.includes(finding.id);
                  const isActive = activeFindingId === finding.id;
                  const systemHidden =
                    !!target && !scene.visible.includes(target.primarySystem);
                  return (
                    <div
                      key={finding.id}
                      role="listitem"
                      className={`pb-finding-row is-${finding.severity} ${isActive ? 'is-active' : ''} ${!findingEnabled ? 'is-dim' : ''}`}
                    >
                      <button
                        type="button"
                        className="pb-finding-select"
                        onClick={() => handleSelectFinding(finding)}
                        disabled={!target}
                      >
                        <span className="pb-finding-meta">
                          <span className={`pb-sev-dot is-${finding.severity}`} aria-hidden="true" />
                          <span className="pb-finding-sev">{SEVERITY_LABELS[finding.severity]}</span>
                          {systemHidden && <span className="pb-finding-hidden">Hidden</span>}
                        </span>
                        <span className="pb-finding-name">{finding.title}</span>
                      </button>
                      <button
                        type="button"
                        className="pb-finding-eye"
                        aria-pressed={!disabledFindingIds.includes(finding.id)}
                        aria-label={
                          disabledFindingIds.includes(finding.id)
                            ? `Show ${finding.title} highlight`
                            : `Hide ${finding.title} highlight`
                        }
                        title={
                          disabledFindingIds.includes(finding.id)
                            ? 'Show highlight'
                            : 'Hide highlight'
                        }
                        onClick={() => toggleFindingVisibility(finding.id)}
                      >
                        {disabledFindingIds.includes(finding.id) ? <EyeOff /> : <Eye />}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            {!selectedConcept ? (
              <>
                <div className="pb-empty-state">
                  <div className="pb-empty-icon" aria-hidden="true">
                    <Crosshair />
                  </div>
                  <h3>No anatomical region selected</h3>
                  <p>
                    Click any structure on the 3D body or select a fictional clinical finding above
                    to inspect its identifier, anatomical context, and case details.
                  </p>
                </div>

                {activeEvent && (
                  <section className="pb-section" aria-label="Selected timeline event">
                    <h3>Selected timeline entry</h3>
                    <dl className="pb-dl">
                      <dt>Date</dt>
                      <dd>{formatClinicalDate(activeEvent.date)}</dd>
                      <dt>Category</dt>
                      <dd>{EVENT_KIND_LABELS[activeEvent.kind]}</dd>
                      <dt>Department</dt>
                      <dd>{activeEvent.department}</dd>
                      <dt>Priority</dt>
                      <dd>{ATTENTION_LABELS[activeEvent.attention]}</dd>
                      {activeEvent.regionLabel && (
                        <>
                          <dt>Region note</dt>
                          <dd>{activeEvent.regionLabel}</dd>
                        </>
                      )}
                    </dl>
                    <p>{activeEvent.summary}</p>
                  </section>
                )}

                <section className="pb-section">
                  <h3>Stage 2 clinical workspace</h3>
                  <p className="pb-section-note">
                    Demonstration markers use fictional data only and do not represent real
                    diagnoses, medical advice, or prescriptions.
                  </p>
                  <dl className="pb-dl">
                    <dt>Visible systems</dt>
                    <dd>
                      {atlas ? `${activeSystemCount} of ${orderedSystems.length}` : `${scene.visible.length}`}
                    </dd>
                    <dt>Model source</dt>
                    <dd>{edition(sex).label} · {edition(sex).dataset}</dd>
                  </dl>
                </section>
              </>
            ) : (
              <>
                <div className="pb-selected-header">
                  <div className="pb-selected-kicker">
                    <span>{primaryPart ? systemName(primaryPart.system) : 'Anatomical region'}</span>
                    {totalSelectedCount > 1 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {isPartiallyVisible
                            ? `${visibleSelectedCount} of ${totalSelectedCount} meshes visible`
                            : `${visibleSelectedCount} meshes`}
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="pb-selected-title">{displayName(selectedConcept.name, 'en')}</h3>
                  {selectedPart &&
                    displayName(selectedPart.name, 'en') !== displayName(selectedConcept.name, 'en') && (
                      <span className="pb-selected-sub">
                        Selected mesh: {displayName(selectedPart.name, 'en')}
                      </span>
                    )}
                  <dl className="pb-selected-meta">
                    <dt>Part ID</dt>
                    <dd className="is-mono">{selectedPart?.id ?? selectedConcept.elements[0]}</dd>
                    <dt>Concept ID</dt>
                    <dd className="is-mono">{selectedConcept.id}</dd>
                    <dt>System</dt>
                    <dd>{primaryPart ? systemName(primaryPart.system) : 'Unknown'}</dd>
                  </dl>
                </div>

                {selectedFindings.length > 0 &&
                  selectedFindings.map((finding) => (
                    <div
                      key={finding.id}
                      className={`pb-region-alert is-${finding.severity}`}
                      role="note"
                    >
                      <div className="pb-region-alert-head">
                        <span className={`pb-sev-dot is-${finding.severity}`} aria-hidden="true" />
                        <span>
                          {finding.title} · {SEVERITY_LABELS[finding.severity]} (Demo)
                        </span>
                      </div>
                      <p>{finding.summary}</p>
                      <span className="pb-region-alert-meta">
                        {finding.department} · {formatClinicalDate(finding.updatedDate)}
                      </span>
                    </div>
                  ))}

                {!selectedFindings.length && demoRegionNote && (
                  <div
                    className={`pb-region-alert ${demoRegionNote.attention === 'alert' ? 'is-high' : 'is-moderate'}`}
                    role="note"
                  >
                    <div className="pb-region-alert-head">
                      <AlertTriangle aria-hidden="true" />
                      <span>{demoRegionNote.label}</span>
                    </div>
                    <p>{demoRegionNote.note}</p>
                  </div>
                )}

                <div className="pb-action-row">
                  <button type="button" className="pb-btn-outline" onClick={focusSelected}>
                    <Focus />
                    <span>Focus</span>
                  </button>
                  <button
                    type="button"
                    className="pb-btn-outline"
                    aria-pressed={scene.isolate}
                    onClick={toggleIsolate}
                  >
                    <span>{scene.isolate ? 'Show all' : 'Isolate'}</span>
                  </button>
                  <button
                    type="button"
                    className="pb-btn-outline"
                    aria-pressed={!!scene.ghost}
                    disabled={scene.isolate}
                    onClick={toggleGhost}
                  >
                    <span>Ghost others</span>
                  </button>
                  <button type="button" className="pb-btn-outline" onClick={hideSelected}>
                    <EyeOff />
                    <span>Hide</span>
                  </button>
                </div>

                {anatomyDescription && (
                  <section className="pb-section">
                    <h3>Anatomical reference</h3>
                    <p>{anatomyDescription}</p>
                  </section>
                )}

                <section className="pb-section" aria-label="Placeholder case details">
                  <h3>Case details (demo)</h3>
                  <p className="pb-section-note">
                    Fictional demonstration record only. No diagnosis, medical advice, or
                    prescription data is generated.
                  </p>
                  <div className="pb-placeholder-list">
                    <div className="pb-placeholder-row">
                      <strong>Clinical observations</strong>
                      <span>
                        {selectedFindings.length
                          ? `${selectedFindings.length} fictional marker${selectedFindings.length === 1 ? '' : 's'} linked to ${displayName(selectedConcept.name, 'en')}.`
                          : `No structured observations attached to ${displayName(selectedConcept.name, 'en')} in this demo record.`}
                      </span>
                    </div>
                    <div className="pb-placeholder-row">
                      <strong>Associated encounters</strong>
                      <span>
                        {activeEvent
                          ? `Currently previewing timeline entry: ${activeEvent.title} (${formatClinicalDate(activeEvent.date)}).`
                          : 'Select an entry from the medical history timeline below to review encounter notes.'}
                      </span>
                    </div>
                    <div className="pb-placeholder-row">
                      <strong>Imaging &amp; diagnostic notes</strong>
                      <span>Reserved for paired radiology findings and clinician annotations.</span>
                    </div>
                  </div>
                </section>
              </>
            )}
          </div>
        </aside>
      </div>

      {/* Zone 4: Medical History Timeline */}
      <section className="pb-timeline" aria-label="Medical history timeline">
        <div className="pb-timeline-head">
          <div className="pb-timeline-title-group">
            <h2>Medical History Timeline</h2>
            <span className="pb-timeline-count">
              {filteredEvents.length} of {DEMO_TIMELINE_EVENTS.length} demo events
            </span>
          </div>

          <div className="pb-date-controls">
            <label className="pb-date-field">
              <Calendar aria-hidden="true" />
              <span>Start</span>
              <input
                type="date"
                value={startDate}
                max={endDate || undefined}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </label>
            <label className="pb-date-field">
              <span>End</span>
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </label>
            <button type="button" className="pb-btn-outline" onClick={resetDateRange}>
              Reset dates
            </button>
          </div>
        </div>

        <div className="pb-timeline-track" role="list">
          {filteredEvents.length === 0 ? (
            <div className="pb-timeline-empty">
              No demonstration events fall between {startDate || 'start'} and {endDate || 'end'}.
            </div>
          ) : (
            filteredEvents.map((event) => {
              const selected = activeEventId === event.id;
              return (
                <button
                  key={event.id}
                  type="button"
                  role="listitem"
                  aria-pressed={selected}
                  className={`pb-event-btn ${event.attention === 'alert' ? 'is-alert' : event.attention === 'review' ? 'is-review' : ''}`}
                  onClick={() => setActiveEventId((cur) => (cur === event.id ? null : event.id))}
                >
                  <span className="pb-event-meta">
                    <span>{formatClinicalDate(event.date)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{EVENT_KIND_LABELS[event.kind]}</span>
                    {event.attention !== 'routine' && (
                      <span
                        className={`pb-event-attention ${event.attention === 'alert' ? 'is-alert' : 'is-review'}`}
                      >
                        {ATTENTION_LABELS[event.attention]}
                      </span>
                    )}
                  </span>
                  <span className="pb-event-title">{event.title}</span>
                  <span className="pb-event-dept">{event.department}</span>
                </button>
              );
            })
          )}
        </div>

        {activeEvent && (
          <div
            className={`pb-event-detail ${activeEvent.attention === 'alert' ? 'is-alert' : activeEvent.attention === 'review' ? 'is-review' : ''}`}
            role="region"
            aria-label="Selected timeline event details"
          >
            <div className="pb-event-detail-main">
              <div className="pb-event-detail-meta">
                <strong>{activeEvent.title}</strong>
                <span aria-hidden="true">·</span>
                <span>{formatClinicalDate(activeEvent.date)}</span>
                <span aria-hidden="true">·</span>
                <span>{EVENT_KIND_LABELS[activeEvent.kind]}</span>
                <span aria-hidden="true">·</span>
                <span>{activeEvent.department}</span>
                {activeEvent.regionLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{activeEvent.regionLabel}</span>
                  </>
                )}
              </div>
              <p>{activeEvent.summary}</p>
            </div>
            <button
              type="button"
              className="pb-btn-outline"
              onClick={() => setActiveEventId(null)}
              aria-label="Close event details"
            >
              Close
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
