import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  Crosshair,
  Eye,
  EyeOff,
  FileText,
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
import { MedicalTimeline } from './MedicalTimeline';
import { PatientOverview } from './PatientOverview';
import { PrescriptionPanel } from './PrescriptionPanel';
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
  SEVERITY_LABELS,
  TIMELINE_CATEGORY_LABELS,
  captureIsolationSnapshot,
  computeAnatomicalDistribution,
  computeClinicalTrends,
  computePatientOverviewMetrics,
  filterAndSortTimelineEvents,
  formatClinicalDate,
  getDatePresetRange,
  getDemoPatient,
  getDemoRegionNotes,
  getDemoTimelineEvents,
  getEventsForFinding,
  getEventsForSelection,
  getFindingForEvent,
  getFindingsForSelection,
  getOrderedSystems,
  pushNavHistory,
  readSexFromSearch,
  reconcileSelectionForSystems,
  resolveConditionHighlights,
  resolveEventAnatomyTarget,
  resolveFindingTarget,
  restoreIsolationSnapshot,
  type ClinicalEvent,
  type ClinicalFinding,
  type ClinicalNavEntry,
  type IsolationOrigin,
  type IsolationSnapshot,
  type TimelineCategory,
  type TimelineFilterSnapshot,
  type TimelinePresetId,
  type TimelineSortOrder,
} from './patient-brief-data';
import {
  createDemoSamplePrescriptions,
  getPrescriptionsForSelection,
  resolvePrescriptionAnatomy,
  type PrescriptionRecord,
} from './prescription-anatomy-map';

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
  const [activePreset, setActivePreset] = useState<TimelinePresetId>('all');
  const [activeCategory, setActiveCategory] = useState<TimelineCategory | 'all'>('all');
  const [sortOrder, setSortOrder] = useState<TimelineSortOrder>('asc');
  const [activeEventId, setActiveEventId] = useState<string | null>(null);
  const [isolationSnapshot, setIsolationSnapshot] = useState<IsolationSnapshot | null>(null);
  const [isolationOrigin, setIsolationOrigin] = useState<IsolationOrigin | null>(null);
  const [savedTimelineFilters, setSavedTimelineFilters] = useState<TimelineFilterSnapshot | null>(null);
  const [contextHistory, setContextHistory] = useState<ClinicalNavEntry[]>([]);
  const [briefTab, setBriefTab] = useState<'workspace' | 'overview' | 'prescriptions'>('workspace');
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>(() =>
    createDemoSamplePrescriptions(),
  );
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState<string | null>(
    'rx-demo-cardiac',
  );
  const [activePrescriptionId, setActivePrescriptionId] = useState<string | null>(null);

  const counter = useRef(1);
  const cubeRef = useRef<HTMLDivElement | null>(null);
  const inspectorBodyRef = useRef<HTMLDivElement | null>(null);
  const eventCardRef = useRef<HTMLElement | null>(null);
  const prevSexRef = useRef<Sex>(sex);
  const objectUrlsRef = useRef<Set<string>>(new Set());

  // Release temporary browser object URLs on unmount (no permanent storage used).
  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, []);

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
    setStartDate(DEFAULT_TIMELINE_START);
    setEndDate(DEFAULT_TIMELINE_END);
    setActivePreset('all');
    setActiveCategory('all');
    setSortOrder('asc');
    setShowLayers(false);
    setShowConditions(true);
    setIsolationSnapshot(null);
    setIsolationOrigin(null);
    setSavedTimelineFilters(null);
    setContextHistory([]);
    setActivePrescriptionId(null);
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

  const timelineEvents = useMemo(() => getDemoTimelineEvents(sex), [sex]);

  const filteredEvents = useMemo(
    () =>
      filterAndSortTimelineEvents(timelineEvents, {
        startDate,
        endDate,
        category: activeCategory,
        sortOrder,
      }),
    [timelineEvents, startDate, endDate, activeCategory, sortOrder],
  );

  const filteredEventIds = useMemo(
    () => new Set(filteredEvents.map((event) => event.id)),
    [filteredEvents],
  );

  // Enforce a single authoritative selected-event state: clear stale selection when filters exclude it.
  useEffect(() => {
    if (activeEventId && !filteredEventIds.has(activeEventId)) {
      setActiveEventId(null);
    }
  }, [activeEventId, filteredEventIds]);

  const activeEvent: ClinicalEvent | null = useMemo(() => {
    if (!activeEventId) return null;
    return filteredEvents.find((event) => event.id === activeEventId) ?? null;
  }, [activeEventId, filteredEvents]);

  const eventTargets = useMemo(() => {
    const map = new Map<string, ReturnType<typeof resolveEventAnatomyTarget>>();
    for (const event of timelineEvents) {
      map.set(event.id, resolveEventAnatomyTarget(atlas, event));
    }
    return map;
  }, [atlas, timelineEvents]);

  const linkedEventIds = useMemo(() => {
    const set = new Set<string>();
    for (const [id, target] of eventTargets) {
      if (target) set.add(id);
    }
    return set;
  }, [eventTargets]);

  const hiddenSystemEventIds = useMemo(() => {
    const set = new Set<string>();
    for (const [id, target] of eventTargets) {
      if (target && !scene.visible.includes(target.primarySystem)) set.add(id);
    }
    return set;
  }, [eventTargets, scene.visible]);

  const activeEventTarget = useMemo(
    () => (activeEvent ? eventTargets.get(activeEvent.id) ?? null : null),
    [activeEvent, eventTargets],
  );

  const selectedPart = useMemo(() => {
    if (!selectedPartId) return null;
    return partMap.get(selectedPartId) ?? null;
  }, [selectedPartId, partMap]);

  const primaryPart = useMemo(() => {
    if (selectedPart) return selectedPart;
    if (!selectedConcept) return null;
    return partMap.get(selectedConcept.elements[0]) ?? null;
  }, [selectedPart, selectedConcept, partMap]);

  const selectedFindings = useMemo(
    () =>
      getFindingsForSelection(
        DEMO_CLINICAL_FINDINGS,
        atlas,
        selectedConcept,
        selectedPartId,
        scene.selected,
      ),
    [atlas, selectedConcept, selectedPartId, scene.selected],
  );

  const selectionEvents = useMemo(
    () =>
      getEventsForSelection(
        timelineEvents,
        atlas,
        selectedConcept,
        selectedPartId,
        scene.selected,
      ),
    [timelineEvents, atlas, selectedConcept, selectedPartId, scene.selected],
  );

  const activeFinding = useMemo(
    () => (activeFindingId ? DEMO_CLINICAL_FINDINGS.find((f) => f.id === activeFindingId) ?? null : null),
    [activeFindingId],
  );

  const activeFindingEvents = useMemo(
    () => getEventsForFinding(timelineEvents, activeFinding),
    [timelineEvents, activeFinding],
  );

  const findingEventCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const finding of DEMO_CLINICAL_FINDINGS) {
      map.set(finding.id, getEventsForFinding(timelineEvents, finding).length);
    }
    return map;
  }, [timelineEvents]);

  const activeEventFinding = useMemo(
    () => getFindingForEvent(DEMO_CLINICAL_FINDINGS, activeEvent),
    [activeEvent],
  );

  const overviewMetrics = useMemo(
    () => computePatientOverviewMetrics(DEMO_CLINICAL_FINDINGS, timelineEvents, filteredEvents),
    [timelineEvents, filteredEvents],
  );

  const clinicalTrends = useMemo(
    () => computeClinicalTrends(DEMO_CLINICAL_FINDINGS, timelineEvents),
    [timelineEvents],
  );

  const anatomicalDistribution = useMemo(
    () => computeAnatomicalDistribution(atlas, DEMO_CLINICAL_FINDINGS),
    [atlas],
  );

  const selectedPrescriptions = useMemo(
    () =>
      getPrescriptionsForSelection(
        prescriptions,
        atlas,
        selectedConcept,
        selectedPartId,
        scene.selected,
      ),
    [prescriptions, atlas, selectedConcept, selectedPartId, scene.selected],
  );

  const activePrescription = useMemo(
    () =>
      activePrescriptionId
        ? prescriptions.find((record) => record.id === activePrescriptionId) ?? null
        : null,
    [prescriptions, activePrescriptionId],
  );

  const activePrescriptionEvaluation = useMemo(
    () =>
      activePrescription
        ? resolvePrescriptionAnatomy(
            atlas,
            activePrescription.extracted,
            activePrescription.selectedRuleIds,
          )
        : null,
    [atlas, activePrescription],
  );

  const hasActiveTimelineFilters = activePreset !== 'all' || activeCategory !== 'all';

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
    if (activeEventId && eventCardRef.current) {
      eventCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeEventId]);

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

    if (scene.isolate) {
      if (!reconciled.selectedIds.length) {
        setIsolationSnapshot(null);
        setIsolationOrigin(null);
      } else {
        setIsolationSnapshot((prev) => ({
          visible: [...nextVisible],
          hidden: prev?.hidden ?? scene.hidden,
        }));
      }
    }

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

  function captureSnapshotIfEnteringIsolation() {
    if (!scene.isolate) {
      setIsolationSnapshot(captureIsolationSnapshot(scene.visible, scene.hidden));
    }
  }

  function restoreFullBody() {
    const restored = restoreIsolationSnapshot(isolationSnapshot, scene.visible, scene.hidden);
    const reconciled = reconcileSelectionForSystems(
      atlas,
      scene.selected,
      selectedConcept,
      selectedPartId,
      undefined,
      restored.visible,
      restored.hidden,
      false,
      false,
    );

    setIsolationSnapshot(null);
    setIsolationOrigin(null);
    setSelectedConcept(reconciled.selectedConcept);
    setSelectedPartId(reconciled.selectedPartId);
    if (!reconciled.selectedConcept) setActiveFindingId(null);

    setScene((s) => ({
      ...s,
      visible: restored.visible,
      hidden: restored.hidden,
      selected: reconciled.selectedIds,
      focus: undefined,
      isolate: false,
      ghost: false,
      rotate: false,
      reset: s.reset + 1,
    }));
  }

  function captureCurrentNavEntry(): ClinicalNavEntry | null {
    if (activeFindingId) {
      const f = DEMO_CLINICAL_FINDINGS.find((item) => item.id === activeFindingId);
      return {
        kind: 'finding',
        label: f?.title ?? 'Clinical finding',
        selectedConcept,
        selectedPartId,
        selectedIds: [...scene.selected],
        activeFindingId,
        activeEventId,
        isolate: scene.isolate,
        visible: [...scene.visible],
        hidden: scene.hidden ? [...scene.hidden] : undefined,
        isolationSnapshot,
        isolationOrigin,
      };
    }
    if (selectedConcept) {
      return {
        kind: 'anatomy',
        label: displayName(selectedConcept.name, 'en'),
        selectedConcept,
        selectedPartId,
        selectedIds: [...scene.selected],
        activeFindingId: null,
        activeEventId,
        isolate: scene.isolate,
        visible: [...scene.visible],
        hidden: scene.hidden ? [...scene.hidden] : undefined,
        isolationSnapshot,
        isolationOrigin,
      };
    }
    if (activeEventId) {
      const ev = timelineEvents.find((item) => item.id === activeEventId);
      return {
        kind: 'timeline',
        label: ev?.title ?? 'Timeline event',
        selectedConcept: null,
        selectedPartId: null,
        selectedIds: [],
        activeFindingId: null,
        activeEventId,
        isolate: scene.isolate,
        visible: [...scene.visible],
        hidden: scene.hidden ? [...scene.hidden] : undefined,
        isolationSnapshot,
        isolationOrigin,
      };
    }
    return null;
  }

  function pushCurrentContext() {
    const entry = captureCurrentNavEntry();
    if (!entry) return;
    setContextHistory((prev) => pushNavHistory(prev, entry));
  }

  function handleNavigateBack() {
    if (!contextHistory.length) return;
    const prevEntry = contextHistory[contextHistory.length - 1];
    setContextHistory((prev) => prev.slice(0, -1));

    const validParts = atlas ? new Set(atlas.parts.map((p) => p.id)) : new Set<string>();
    const validatedIds = prevEntry.selectedIds.filter((id) => validParts.has(id));
    const hasConcept = !!prevEntry.selectedConcept && validatedIds.length > 0;

    if (prevEntry.isolate && hasConcept) {
      setIsolationSnapshot(prevEntry.isolationSnapshot);
      setIsolationOrigin(prevEntry.isolationOrigin);
      setSelectedConcept(prevEntry.selectedConcept);
      setSelectedPartId(
        prevEntry.selectedPartId && validatedIds.includes(prevEntry.selectedPartId)
          ? prevEntry.selectedPartId
          : validatedIds[0],
      );
      setActiveFindingId(prevEntry.activeFindingId);
      setActiveEventId(
        prevEntry.activeEventId && filteredEventIds.has(prevEntry.activeEventId)
          ? prevEntry.activeEventId
          : null,
      );
      setScene((s) => ({
        ...s,
        visible: [...prevEntry.visible],
        hidden: prevEntry.hidden ? [...prevEntry.hidden] : undefined,
        selected: validatedIds,
        focus: validatedIds,
        isolate: true,
        ghost: false,
        rotate: false,
        reset: s.reset + 1,
      }));
      return;
    }

    const reconciled = reconcileSelectionForSystems(
      atlas,
      validatedIds,
      hasConcept ? prevEntry.selectedConcept : null,
      prevEntry.selectedPartId,
      undefined,
      prevEntry.visible,
      prevEntry.hidden,
      false,
      false,
    );

    setIsolationSnapshot(null);
    setIsolationOrigin(null);
    setSelectedConcept(reconciled.selectedConcept);
    setSelectedPartId(reconciled.selectedPartId);
    setActiveFindingId(reconciled.selectedConcept ? prevEntry.activeFindingId : null);
    setActiveEventId(
      prevEntry.activeEventId && filteredEventIds.has(prevEntry.activeEventId)
        ? prevEntry.activeEventId
        : null,
    );
    setScene((s) => ({
      ...s,
      visible: [...prevEntry.visible],
      hidden: prevEntry.hidden ? [...prevEntry.hidden] : undefined,
      selected: reconciled.selectedIds,
      focus: undefined,
      isolate: false,
      ghost: false,
      rotate: false,
      reset: s.reset + 1,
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

    pushCurrentContext();
    captureSnapshotIfEnteringIsolation();
    setIsolationOrigin({
      kind: 'structure',
      label: displayName(concept.name, 'en'),
    });
    setSelectedPartId(part.id);
    setSelectedConcept(concept);
    setActiveFindingId(null);
    setActivePrescriptionId(null);
    setScene((s) => ({
      ...s,
      selected: ids,
      focus: ids,
      isolate: true,
      ghost: false,
      rotate: false,
      reset: s.reset + 1,
    }));
  }

  function handleSelectFinding(finding: ClinicalFinding) {
    if (!atlas) return;
    const target = findingTargets.get(finding.id) ?? resolveFindingTarget(atlas, finding);
    if (!target) return;

    pushCurrentContext();
    // Preserve pre-isolation system visibility without mutating scene.visible or scene.hidden,
    // so Restore Full Body returns the exact system state that existed before isolation.
    captureSnapshotIfEnteringIsolation();
    setIsolationOrigin({
      kind: 'finding',
      label: finding.title,
    });
    setDisabledFindingIds((prev) => prev.filter((id) => id !== finding.id));
    setActiveFindingId(finding.id);
    setActivePrescriptionId(null);
    setSelectedPartId(target.ids[0]);
    setSelectedConcept(target.concept);
    if (finding.eventId && filteredEventIds.has(finding.eventId)) {
      setActiveEventId(finding.eventId);
    } else {
      setActiveEventId(null);
    }

    setScene((s) => ({
      ...s,
      selected: target.ids,
      focus: target.ids,
      isolate: true,
      ghost: false,
      rotate: false,
      reset: s.reset + 1,
    }));
  }

  // User-controlled isolation triggered explicitly from "Isolate in 3D" buttons on timeline events.
  function handleFocusEventAnatomy(event: ClinicalEvent) {
    if (!atlas) return;
    const target = eventTargets.get(event.id) ?? resolveEventAnatomyTarget(atlas, event);
    if (!target) return;

    pushCurrentContext();
    captureSnapshotIfEnteringIsolation();
    setIsolationOrigin({
      kind: 'event',
      label: event.title,
    });
    if (event.findingId) {
      setDisabledFindingIds((prev) => prev.filter((id) => id !== event.findingId));
      setActiveFindingId(event.findingId);
    } else {
      setActiveFindingId(null);
    }
    setSelectedPartId(target.ids[0]);
    setSelectedConcept(target.concept);
    setActivePrescriptionId(null);

    setScene((s) => ({
      ...s,
      selected: target.ids,
      focus: target.ids,
      isolate: true,
      ghost: false,
      rotate: false,
      reset: s.reset + 1,
    }));
  }

  function handleUploadPrescription(file: File, fileType: 'pdf' | 'image', mimeType: string) {
    const objectUrl = URL.createObjectURL(file);
    objectUrlsRef.current.add(objectUrl);
    const id = `rx-upload-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const today = new Date().toISOString().slice(0, 10);
    const newRecord: PrescriptionRecord = {
      id,
      fileName: file.name,
      fileType,
      fileSizeBytes: file.size,
      mimeType,
      objectUrl,
      uploadedAt: today,
      extractionMode: 'manual',
      extracted: {
        diagnosis: '',
        indication: '',
        findings: '',
        medications: [],
        prescriptionDate: today,
        doctorName: '',
      },
      selectedRuleIds: [],
      confirmed: false,
      isDemo: true,
    };
    setPrescriptions((prev) => [newRecord, ...prev]);
    setSelectedPrescriptionId(id);
  }

  function handleUpdatePrescription(id: string, patch: Partial<PrescriptionRecord>) {
    setPrescriptions((prev) =>
      prev.map((record) => (record.id === id ? { ...record, ...patch } : record)),
    );
  }

  function handleDeletePrescription(id: string) {
    const target = prescriptions.find((record) => record.id === id);
    if (target?.objectUrl) {
      URL.revokeObjectURL(target.objectUrl);
      objectUrlsRef.current.delete(target.objectUrl);
    }
    const next = prescriptions.filter((record) => record.id !== id);
    setPrescriptions(next);
    if (activePrescriptionId === id) setActivePrescriptionId(null);
    if (selectedPrescriptionId === id) setSelectedPrescriptionId(next[0]?.id ?? null);
  }

  function handleApplyPrescriptionTo3D(record: PrescriptionRecord, isolate: boolean) {
    if (!atlas) return;
    const evaluation = resolvePrescriptionAnatomy(atlas, record.extracted, record.selectedRuleIds);
    if (!evaluation.resolvedPartIds.length || !evaluation.concept) return;

    pushCurrentContext();
    setActivePrescriptionId(record.id);
    setSelectedPrescriptionId(record.id);
    setActiveFindingId(null);
    setSelectedConcept(evaluation.concept);
    setSelectedPartId(evaluation.resolvedPartIds[0]);
    setBriefTab('workspace');

    if (isolate) {
      captureSnapshotIfEnteringIsolation();
      setIsolationOrigin({
        kind: 'prescription',
        label: record.extracted.diagnosis || record.fileName,
      });
      setScene((s) => ({
        ...s,
        selected: evaluation.resolvedPartIds,
        focus: evaluation.resolvedPartIds,
        isolate: true,
        ghost: false,
        rotate: false,
        reset: s.reset + 1,
      }));
      return;
    }

    // Highlight in full body without auto-isolating; restore pre-isolation visibility if currently isolated.
    const restored = scene.isolate
      ? restoreIsolationSnapshot(isolationSnapshot, scene.visible, scene.hidden)
      : null;
    if (scene.isolate) {
      setIsolationSnapshot(null);
      setIsolationOrigin(null);
    }
    setScene((s) => ({
      ...s,
      ...(restored ? { visible: restored.visible, hidden: restored.hidden } : {}),
      selected: evaluation.resolvedPartIds,
      focus: evaluation.resolvedPartIds,
      isolate: false,
      ghost: false,
      rotate: false,
      reset: s.reset + 1,
    }));
  }

  function handleOpenPrescription(recordId: string) {
    setSelectedPrescriptionId(recordId);
    setBriefTab('prescriptions');
  }

  // Selecting an event updates the unified Case Details event card without moving the 3D camera.
  function handleSelectEvent(eventId: string | null) {
    if (eventId && eventId !== activeEventId) {
      pushCurrentContext();
    }
    setActiveEventId(eventId);
  }

  // Non-destructively reveals a filtered-out event while preserving the user's previous filters.
  function revealEventOnTimeline(eventId: string) {
    pushCurrentContext();
    if (!filteredEventIds.has(eventId) && !savedTimelineFilters) {
      setSavedTimelineFilters({
        startDate,
        endDate,
        activePreset,
        activeCategory,
        sortOrder,
      });
    }
    setStartDate(DEFAULT_TIMELINE_START);
    setEndDate(DEFAULT_TIMELINE_END);
    setActivePreset('all');
    setActiveCategory('all');
    setActiveEventId(eventId);
  }

  function restoreSavedTimelineFilters() {
    if (!savedTimelineFilters) return;
    setStartDate(savedTimelineFilters.startDate);
    setEndDate(savedTimelineFilters.endDate);
    setActivePreset(savedTimelineFilters.activePreset);
    setActiveCategory(savedTimelineFilters.activeCategory);
    setSortOrder(savedTimelineFilters.sortOrder);
    setSavedTimelineFilters(null);
  }

  function toggleFindingVisibility(findingId: string) {
    setDisabledFindingIds((prev) =>
      prev.includes(findingId) ? prev.filter((id) => id !== findingId) : [...prev, findingId],
    );
  }

  function clearSelection() {
    const wasIsolated = scene.isolate;
    const restored = wasIsolated
      ? restoreIsolationSnapshot(isolationSnapshot, scene.visible, scene.hidden)
      : null;

    setIsolationSnapshot(null);
    setIsolationOrigin(null);
    setSelectedPartId(null);
    setSelectedConcept(null);
    setActiveFindingId(null);
    setActivePrescriptionId(null);
    setScene((s) => ({
      ...s,
      ...(restored ? { visible: restored.visible, hidden: restored.hidden } : {}),
      selected: [],
      isolate: false,
      ghost: false,
      focus: undefined,
      ...(wasIsolated ? { reset: s.reset + 1 } : {}),
    }));
  }

  function toggleIsolate() {
    if (!selectedConcept) return;
    if (scene.isolate) {
      restoreFullBody();
      return;
    }
    captureSnapshotIfEnteringIsolation();
    setIsolationOrigin({
      kind: 'structure',
      label: displayName(selectedConcept.name, 'en'),
    });
    setScene((s) => ({
      ...s,
      isolate: true,
      ghost: false,
      focus: s.selected,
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
    const wasIsolated = scene.isolate;
    const restored = wasIsolated
      ? restoreIsolationSnapshot(isolationSnapshot, scene.visible, scene.hidden)
      : null;
    const baseHidden = restored ? restored.hidden ?? [] : scene.hidden ?? [];
    const toHide = scene.selected.length ? scene.selected : selectedConcept.elements;

    setIsolationSnapshot(null);
    setIsolationOrigin(null);
    setSelectedPartId(null);
    setSelectedConcept(null);
    setActiveFindingId(null);
    setActivePrescriptionId(null);
    setScene((s) => ({
      ...s,
      ...(restored ? { visible: restored.visible } : {}),
      hidden: Array.from(new Set([...baseHidden, ...toHide])),
      selected: [],
      isolate: false,
      ghost: false,
      focus: undefined,
      ...(wasIsolated ? { reset: s.reset + 1 } : {}),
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
    setIsolationSnapshot(null);
    setIsolationOrigin(null);
    setSavedTimelineFilters(null);
    setContextHistory([]);
    setActivePrescriptionId(null);
    setScene({
      ...initial(sex),
      visible: defaultVisible(sex),
      reset: scene.reset + 1,
    });
  }

  function handleSelectPreset(preset: Exclude<TimelinePresetId, 'custom'>) {
    const range = getDatePresetRange(preset, patient.lastUpdated);
    setSavedTimelineFilters(null);
    setStartDate(range.start);
    setEndDate(range.end);
    setActivePreset(preset);
  }

  function handleStartDateChange(value: string) {
    setSavedTimelineFilters(null);
    setStartDate(value);
    setActivePreset('custom');
  }

  function handleEndDateChange(value: string) {
    setSavedTimelineFilters(null);
    setEndDate(value);
    setActivePreset('custom');
  }

  function handleSelectCategory(category: TimelineCategory | 'all') {
    setSavedTimelineFilters(null);
    setActiveCategory(category);
  }

  function resetTimelineFilters() {
    setSavedTimelineFilters(null);
    setStartDate(DEFAULT_TIMELINE_START);
    setEndDate(DEFAULT_TIMELINE_END);
    setActivePreset('all');
    setActiveCategory('all');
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

        <div className="pb-mode-switch" role="tablist" aria-label="Patient Brief section">
          <button
            type="button"
            role="tab"
            className={briefTab === 'workspace' ? 'is-active' : undefined}
            aria-selected={briefTab === 'workspace'}
            onClick={() => setBriefTab('workspace')}
          >
            3D Workspace
          </button>
          <button
            type="button"
            role="tab"
            className={briefTab === 'overview' ? 'is-active' : undefined}
            aria-selected={briefTab === 'overview'}
            onClick={() => setBriefTab('overview')}
          >
            Overview
          </button>
          <button
            type="button"
            role="tab"
            className={briefTab === 'prescriptions' ? 'is-active' : undefined}
            aria-selected={briefTab === 'prescriptions'}
            onClick={() => setBriefTab('prescriptions')}
          >
            Prescriptions
          </button>
        </div>

        <div className="pb-allergy-banner" role="note" aria-label="Allergies">
          <AlertTriangle aria-hidden="true" />
          <span className="pb-allergy-label">Allergies:</span>
          <span className="pb-allergy-text">{patient.allergies.join(' · ')}</span>
        </div>
      </section>

      <div
        className={`pb-content-stage ${
          briefTab === 'overview'
            ? 'is-overview'
            : briefTab === 'prescriptions'
              ? 'is-prescriptions'
              : ''
        }`}
      >
      {briefTab !== 'prescriptions' && (
        <>
      {/* Zone 3: Main split workspace */}
      <div className="pb-workspace" aria-hidden={briefTab !== 'workspace'}>
        {/* Left: Existing Three.js AnatomyScene viewport */}
        <section className="pb-viewport" aria-label="Interactive 3D anatomy viewport">
          {scene.isolate && selectedConcept ? (
            <div className="pb-isolation-banner" role="status" aria-live="polite">
              <div className="pb-isolation-info">
                <span className="pb-isolation-kicker">
                  <Focus aria-hidden="true" />
                  <span>
                    Isolation Mode
                    {isolationOrigin?.kind === 'finding'
                      ? ' · Clinical finding'
                      : isolationOrigin?.kind === 'event'
                        ? ' · Timeline event'
                        : isolationOrigin?.kind === 'prescription'
                          ? ' · Prescription'
                          : ''}
                  </span>
                </span>
                <strong className="pb-isolation-target">
                  {isolationOrigin?.label ?? displayName(selectedConcept.name, 'en')}
                  {visibleSelectedCount > 1 ? ` (${visibleSelectedCount} meshes)` : ''}
                </strong>
              </div>
              <button
                type="button"
                className="pb-restore-btn"
                onClick={restoreFullBody}
              >
                <RotateCcw aria-hidden="true" />
                <span>Restore Full Body</span>
              </button>
            </div>
          ) : (
            <div className="pb-viewport-caption">
              <span className="pb-viewport-title">Anatomical reference model</span>
              <span className="pb-viewport-hint">
                Drag to rotate · Scroll to zoom · Click a structure to isolate
              </span>
            </div>
          )}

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
            {contextHistory.length > 0 && (() => {
              const prev = contextHistory[contextHistory.length - 1];
              return (
                <div className="pb-context-back-bar">
                  <button
                    type="button"
                    className="pb-context-back-btn"
                    onClick={handleNavigateBack}
                  >
                    <ArrowLeft aria-hidden="true" />
                    <span className="pb-context-back-text">
                      Back to <strong>{prev.label}</strong>
                    </span>
                    <span className="pb-context-back-kind">
                      {prev.kind === 'finding'
                        ? 'Finding'
                        : prev.kind === 'timeline'
                          ? 'Timeline'
                          : 'Anatomy'}
                    </span>
                  </button>
                </div>
              );
            })()}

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
                          {(() => {
                            const evCount = findingEventCounts.get(finding.id) ?? 0;
                            return evCount > 0 ? (
                              <span className="pb-finding-ev-count">
                                {evCount} {evCount === 1 ? 'event' : 'events'}
                              </span>
                            ) : null;
                          })()}
                          {scene.isolate && isActive ? (
                            <span className="pb-finding-isolated">Isolated</span>
                          ) : systemHidden ? (
                            <span className="pb-finding-hidden">Hidden</span>
                          ) : null}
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

              {activeFinding && (
                <div className="pb-finding-timeline-box" role="region" aria-label="Linked timeline events for selected finding">
                  <div className="pb-context-head">
                    <span className="pb-context-label">Linked timeline events</span>
                    <span className="pb-context-count">{activeFindingEvents.length}</span>
                  </div>
                  {activeFindingEvents.length > 0 ? (
                    <div className="pb-assoc-events">
                      {activeFindingEvents.map((ev) => {
                        const visibleOnTimeline = filteredEventIds.has(ev.id);
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            className={`pb-assoc-event-btn ${activeEventId === ev.id ? 'is-active' : ''}`}
                            onClick={() =>
                              visibleOnTimeline
                                ? handleSelectEvent(ev.id)
                                : revealEventOnTimeline(ev.id)
                            }
                          >
                            <span className={`pb-cat-dot is-${ev.category}`} aria-hidden="true" />
                            <span className="pb-assoc-event-title">{ev.title}</span>
                            <span className="pb-assoc-event-date">
                              {formatClinicalDate(ev.date)}
                              {!visibleOnTimeline ? ' · Filtered (reveal)' : ''}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="pb-context-empty">No timeline events linked to this finding.</p>
                  )}
                </div>
              )}
            </section>

            {activeEvent && (
              <section
                ref={eventCardRef}
                className={`pb-event-card is-${activeEvent.category} ${
                  activeEvent.attention === 'alert'
                    ? 'is-alert'
                    : activeEvent.attention === 'review'
                      ? 'is-review'
                      : ''
                }`}
                aria-label="Selected timeline event"
              >
                <div className="pb-event-card-head">
                  <div className="pb-event-card-badges">
                    <span className={`pb-cat-dot is-${activeEvent.category}`} aria-hidden="true" />
                    <span className="pb-event-card-cat">
                      {TIMELINE_CATEGORY_LABELS[activeEvent.category]}
                    </span>
                    {activeEvent.attention !== 'routine' && (
                      <span
                        className={`pb-event-attention ${
                          activeEvent.attention === 'alert' ? 'is-alert' : 'is-review'
                        }`}
                      >
                        {ATTENTION_LABELS[activeEvent.attention]}
                      </span>
                    )}
                    <span className="pb-event-card-demo">Fictional demo</span>
                  </div>
                  <button
                    type="button"
                    className="pb-event-card-close"
                    onClick={() => setActiveEventId(null)}
                    aria-label="Close event details"
                  >
                    <X aria-hidden="true" />
                  </button>
                </div>

                <h3 className="pb-event-card-title">{activeEvent.title}</h3>

                <dl className="pb-dl pb-event-card-dl">
                  <dt>Date</dt>
                  <dd>{formatClinicalDate(activeEvent.date)}</dd>
                  <dt>Department</dt>
                  <dd>{activeEvent.department}</dd>
                  {activeEvent.clinician && (
                    <>
                      <dt>Clinician</dt>
                      <dd>{activeEvent.clinician}</dd>
                    </>
                  )}
                  {activeEvent.regionLabel && (
                    <>
                      <dt>Region</dt>
                      <dd>{activeEvent.regionLabel}</dd>
                    </>
                  )}
                </dl>

                <p className="pb-event-card-summary">{activeEvent.summary}</p>

                {activeEvent.observations && activeEvent.observations.length > 0 && (
                  <ul className="pb-event-obs-list">
                    {activeEvent.observations.map((obs) => (
                      <li key={obs}>{obs}</li>
                    ))}
                  </ul>
                )}

                {activeEvent.followUpNote && (
                  <p className="pb-event-followup">{activeEvent.followUpNote}</p>
                )}

                <div className="pb-event-assoc">
                  <div className="pb-event-assoc-row">
                    <span className="pb-event-assoc-label">Anatomy link</span>
                    {activeEventTarget ? (
                      <span className="pb-link-tag is-mapped">
                        <Crosshair aria-hidden="true" />
                        <span>
                          {displayName(activeEventTarget.concept.name, 'en')} ·{' '}
                          {systemName(activeEventTarget.primarySystem)}
                          {activeEventTarget.ids.length > 1
                            ? ` (${activeEventTarget.ids.length} meshes)`
                            : ''}
                        </span>
                      </span>
                    ) : (
                      <span className="pb-link-tag is-unmapped">
                        No 3D anatomical mapping
                      </span>
                    )}
                  </div>
                  {activeEventFinding && (
                    <div className="pb-event-assoc-row">
                      <span className="pb-event-assoc-label">Linked finding</span>
                      <button
                        type="button"
                        className="pb-inline-link"
                        onClick={() => handleSelectFinding(activeEventFinding)}
                      >
                        {activeEventFinding.title} ({SEVERITY_LABELS[activeEventFinding.severity]})
                      </button>
                    </div>
                  )}
                </div>

                {(activeEventTarget || savedTimelineFilters) && (
                  <div className="pb-event-card-actions">
                    {activeEventTarget && (
                      <button
                        type="button"
                        className="pb-btn-outline is-focus"
                        onClick={() => handleFocusEventAnatomy(activeEvent)}
                      >
                        <Focus aria-hidden="true" />
                        <span>Isolate in 3D</span>
                      </button>
                    )}
                    {savedTimelineFilters && (
                      <button
                        type="button"
                        className="pb-btn-outline"
                        onClick={restoreSavedTimelineFilters}
                      >
                        Restore previous filters
                      </button>
                    )}
                  </div>
                )}
              </section>
            )}

            {activePrescription && activePrescriptionEvaluation && (
              <section
                className="pb-rx-detail-card"
                aria-label="Active prescription mapping details"
              >
                <div className="pb-event-card-head">
                  <div className="pb-event-card-badges">
                    <FileText aria-hidden="true" className="pb-rx-detail-icon" />
                    <span className="pb-event-card-cat">Prescription</span>
                    <span className={`pb-rx-status is-${activePrescriptionEvaluation.status}`}>
                      {activePrescriptionEvaluation.status === 'verified'
                        ? 'Verified'
                        : activePrescriptionEvaluation.status === 'ambiguous'
                          ? 'Needs review'
                          : 'No mapping'}
                    </span>
                    <span className="pb-event-card-demo">Session demo</span>
                  </div>
                  <button
                    type="button"
                    className="pb-event-card-close"
                    onClick={() => setActivePrescriptionId(null)}
                    aria-label="Close prescription details"
                  >
                    <X aria-hidden="true" />
                  </button>
                </div>

                <h3 className="pb-event-card-title">
                  {activePrescription.extracted.diagnosis || activePrescription.fileName}
                </h3>

                <dl className="pb-dl pb-event-card-dl">
                  <dt>File</dt>
                  <dd className="is-mono">{activePrescription.fileName}</dd>
                  <dt>Date</dt>
                  <dd>
                    {activePrescription.extracted.prescriptionDate
                      ? formatClinicalDate(activePrescription.extracted.prescriptionDate)
                      : 'Not specified'}
                  </dd>
                  {activePrescription.extracted.doctorName && (
                    <>
                      <dt>Clinician</dt>
                      <dd>{activePrescription.extracted.doctorName}</dd>
                    </>
                  )}
                  {activePrescription.extracted.indication && (
                    <>
                      <dt>Indication</dt>
                      <dd>{activePrescription.extracted.indication}</dd>
                    </>
                  )}
                  {activePrescription.extracted.medications.length > 0 && (
                    <>
                      <dt>Medications</dt>
                      <dd>
                        {activePrescription.extracted.medications.join(', ')}{' '}
                        <span className="pb-rx-med-note">(display only)</span>
                      </dd>
                    </>
                  )}
                </dl>

                {activePrescription.extracted.findings && (
                  <p className="pb-event-card-summary">{activePrescription.extracted.findings}</p>
                )}

                <div className="pb-event-card-actions">
                  <button
                    type="button"
                    className="pb-btn-outline"
                    onClick={() => handleOpenPrescription(activePrescription.id)}
                  >
                    <FileText aria-hidden="true" />
                    <span>View / Edit Prescription</span>
                  </button>
                  {scene.isolate ? (
                    <button
                      type="button"
                      className="pb-btn-outline is-restore"
                      onClick={restoreFullBody}
                    >
                      <RotateCcw aria-hidden="true" />
                      <span>Restore Full Body</span>
                    </button>
                  ) : (
                    activePrescriptionEvaluation.resolvedPartIds.length > 0 && (
                      <button
                        type="button"
                        className="pb-btn-outline is-focus"
                        onClick={() => handleApplyPrescriptionTo3D(activePrescription, true)}
                      >
                        <Focus aria-hidden="true" />
                        <span>Isolate in 3D</span>
                      </button>
                    )
                  )}
                </div>
              </section>
            )}

            {!selectedConcept ? (
              <>
                {!activeEvent && !activePrescription && (
                  <div className="pb-empty-state">
                    <div className="pb-empty-icon" aria-hidden="true">
                      <Crosshair />
                    </div>
                    <h3>No anatomical region selected</h3>
                    <p>
                      Click any structure on the 3D body, choose a fictional clinical finding above,
                      or select a timeline entry below to inspect case details.
                    </p>
                  </div>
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

                <section className="pb-context-panel" aria-label="Related clinical findings">
                  <div className="pb-context-head">
                    <h3>Related Clinical Findings</h3>
                    <span className="pb-context-count">{selectedFindings.length}</span>
                  </div>
                  {selectedFindings.length > 0 ? (
                    selectedFindings.map((finding) => {
                      const evCount = findingEventCounts.get(finding.id) ?? 0;
                      const isCurrentFinding = activeFindingId === finding.id;
                      return (
                        <div
                          key={finding.id}
                          className={`pb-region-alert is-${finding.severity} ${isCurrentFinding ? 'is-active' : ''}`}
                          role="note"
                        >
                          <div className="pb-region-alert-head">
                            <span className={`pb-sev-dot is-${finding.severity}`} aria-hidden="true" />
                            <span>
                              {finding.title} · {SEVERITY_LABELS[finding.severity]} (Demo)
                            </span>
                          </div>
                          <p>{finding.summary}</p>
                          <div className="pb-region-alert-foot">
                            <span className="pb-region-alert-meta">
                              {finding.department} · {formatClinicalDate(finding.updatedDate)} ·{' '}
                              {evCount} {evCount === 1 ? 'event' : 'events'}
                            </span>
                            {!isCurrentFinding && (
                              <button
                                type="button"
                                className="pb-inline-link"
                                onClick={() => handleSelectFinding(finding)}
                              >
                                Open finding
                              </button>
                            )}
                          </div>
                          {finding.eventId && !filteredEventIds.has(finding.eventId) && (
                            <button
                              type="button"
                              className="pb-inline-link"
                              onClick={() => revealEventOnTimeline(finding.eventId!)}
                            >
                              Reveal linked event (keeps previous filters)
                            </button>
                          )}
                        </div>
                      );
                    })
                  ) : demoRegionNote ? (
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
                  ) : (
                    <p className="pb-context-empty">
                      No clinical findings are linked to {displayName(selectedConcept.name, 'en')} in this demo record.
                    </p>
                  )}
                </section>

                <div className="pb-action-row">
                  <button type="button" className="pb-btn-outline" onClick={focusSelected}>
                    <Focus />
                    <span>Focus</span>
                  </button>
                  <button
                    type="button"
                    className={`pb-btn-outline ${scene.isolate ? 'is-restore' : ''}`}
                    aria-pressed={scene.isolate}
                    onClick={toggleIsolate}
                  >
                    <span>{scene.isolate ? 'Restore Full Body' : 'Isolate'}</span>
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

                <section className="pb-context-panel" aria-label="Related clinical history">
                  <div className="pb-context-head">
                    <h3>Related Clinical History</h3>
                    <span className="pb-context-count">{selectionEvents.length}</span>
                  </div>
                  {selectionEvents.length > 0 ? (
                    <div className="pb-assoc-events">
                      {selectionEvents.map((ev) => {
                        const visibleOnTimeline = filteredEventIds.has(ev.id);
                        const hasMapping = linkedEventIds.has(ev.id);
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            className={`pb-assoc-event-btn ${activeEventId === ev.id ? 'is-active' : ''}`}
                            onClick={() =>
                              visibleOnTimeline
                                ? handleSelectEvent(ev.id)
                                : revealEventOnTimeline(ev.id)
                            }
                          >
                            <span className={`pb-cat-dot is-${ev.category}`} aria-hidden="true" />
                            <span className="pb-assoc-event-body">
                              <span className="pb-assoc-event-title">{ev.title}</span>
                              <span className="pb-assoc-event-date">
                                {formatClinicalDate(ev.date)} · {TIMELINE_CATEGORY_LABELS[ev.category]} ·{' '}
                                {hasMapping ? '3D linked' : 'No 3D link'}
                                {!visibleOnTimeline ? ' · Filtered' : ''}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="pb-context-empty">
                      No historical timeline events are mapped to {displayName(selectedConcept.name, 'en')} in this demo record.
                    </p>
                  )}
                </section>

                <section className="pb-context-panel" aria-label="Related prescriptions">
                  <div className="pb-context-head">
                    <h3>Related Prescriptions</h3>
                    <span className="pb-context-count">{selectedPrescriptions.length}</span>
                  </div>
                  {selectedPrescriptions.length > 0 ? (
                    <div className="pb-rx-related-list">
                      {selectedPrescriptions.map(({ record, evaluation }) => (
                        <div key={record.id} className="pb-rx-related-item">
                          <div className="pb-rx-related-top">
                            <span className="pb-rx-related-title">
                              {record.extracted.diagnosis || record.fileName}
                            </span>
                            <span className={`pb-rx-status is-${evaluation.status}`}>
                              {evaluation.status === 'verified' ? 'Verified' : 'Ambiguous'}
                            </span>
                          </div>
                          {record.extracted.indication && (
                            <p className="pb-rx-related-indication">{record.extracted.indication}</p>
                          )}
                          <div className="pb-rx-related-foot">
                            <span className="pb-rx-related-meta">
                              {record.extracted.prescriptionDate
                                ? formatClinicalDate(record.extracted.prescriptionDate)
                                : 'No date'}{' '}
                              · {record.fileName}
                            </span>
                            <button
                              type="button"
                              className="pb-inline-link"
                              onClick={() => handleOpenPrescription(record.id)}
                            >
                              Open prescription
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="pb-context-empty">
                      No confirmed prescriptions are mapped to {displayName(selectedConcept.name, 'en')} in this session.
                    </p>
                  )}
                </section>

                <section className="pb-section" aria-label="Demo notes">
                  <h3>Imaging &amp; diagnostic notes</h3>
                  <p className="pb-section-note">
                    Reserved for paired radiology findings and clinician annotations. Fictional demonstration data only.
                  </p>
                </section>
              </>
            )}
          </div>
        </aside>
      </div>

      {/* Zone 4: Medical History Timeline */}
      <MedicalTimeline
        allEvents={timelineEvents}
        filteredEvents={filteredEvents}
        activeEvent={activeEvent}
        linkedEventIds={linkedEventIds}
        hiddenSystemEventIds={hiddenSystemEventIds}
        startDate={startDate}
        endDate={endDate}
        activePreset={activePreset}
        activeCategory={activeCategory}
        sortOrder={sortOrder}
        onStartDateChange={handleStartDateChange}
        onEndDateChange={handleEndDateChange}
        onSelectPreset={handleSelectPreset}
        onSelectCategory={handleSelectCategory}
        onToggleSortOrder={() => setSortOrder((s) => (s === 'asc' ? 'desc' : 'asc'))}
        onResetFilters={resetTimelineFilters}
        hasSavedFilters={!!savedTimelineFilters}
        onRestoreSavedFilters={restoreSavedTimelineFilters}
        onSelectEvent={handleSelectEvent}
        onFocusEventAnatomy={handleFocusEventAnatomy}
      />
        </>
      )}

      {briefTab === 'overview' && (
        <PatientOverview
          patient={patient}
          sex={sex}
          atlasLoaded={!!atlas}
          metrics={overviewMetrics}
          trends={clinicalTrends}
          distribution={anatomicalDistribution}
          findings={DEMO_CLINICAL_FINDINGS}
          filteredEventIds={filteredEventIds}
          hasActiveTimelineFilters={hasActiveTimelineFilters}
          onSelectFinding={(finding) => {
            setBriefTab('workspace');
            handleSelectFinding(finding);
          }}
          onSelectEvent={(eventId) => {
            setBriefTab('workspace');
            if (filteredEventIds.has(eventId)) handleSelectEvent(eventId);
            else revealEventOnTimeline(eventId);
          }}
          onOpenWorkspace={() => setBriefTab('workspace')}
          onResetTimelineFilters={resetTimelineFilters}
        />
      )}

      {briefTab === 'prescriptions' && (
        <PrescriptionPanel
          atlas={atlas}
          sex={sex}
          prescriptions={prescriptions}
          selectedPrescriptionId={selectedPrescriptionId}
          onSelectPrescription={setSelectedPrescriptionId}
          onUploadFile={handleUploadPrescription}
          onUpdateRecord={handleUpdatePrescription}
          onDeleteRecord={handleDeletePrescription}
          onApplyTo3D={handleApplyPrescriptionTo3D}
          onOpenWorkspace={() => setBriefTab('workspace')}
        />
      )}
      </div>
    </div>
  );
}
