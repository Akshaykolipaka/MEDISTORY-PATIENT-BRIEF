import type { Atlas, ClinicalSeverity, Concept, Part, Sex, SystemId } from './anatomy';
import { SYSTEMS } from './anatomy';

export type ClinicalEventKind = 'visit' | 'imaging' | 'lab' | 'procedure' | 'medication' | 'note';
export type TimelineCategory = 'consultation' | 'investigation' | 'finding' | 'treatment' | 'follow-up';
export type TimelineSortOrder = 'asc' | 'desc';
export type TimelinePresetId = 'all' | '6m' | '1y' | '2026' | 'custom';
export type ClinicalAttention = 'routine' | 'review' | 'alert';

export interface PatientProfile {
  id: string;
  name: string;
  age: number;
  gender: string;
  sex: Sex;
  bloodGroup: string;
  allergies: string[];
  department: string;
  attending: string;
  lastUpdated: string;
  isDemo: true;
}

export interface ClinicalEvent {
  id: string;
  date: string; // ISO YYYY-MM-DD
  title: string;
  kind: ClinicalEventKind;
  category: TimelineCategory;
  attention: ClinicalAttention;
  department: string;
  clinician?: string;
  summary: string;
  observations?: string[];
  followUpNote?: string;
  regionLabel?: string;
  findingId?: string;
  targets?: Record<Sex, FindingTargetSpec>;
  isDemo: true;
}

export interface DemoRegionNote {
  conceptId: string;
  label: string;
  attention: ClinicalAttention;
  note: string;
}

export interface FindingTargetSpec {
  conceptIds: string[];
  partIds?: string[];
  primarySystem: SystemId;
}

export interface ClinicalFinding {
  id: string;
  title: string;
  severity: ClinicalSeverity;
  updatedDate: string;
  department: string;
  summary: string;
  eventId?: string;
  targets: Record<Sex, FindingTargetSpec>;
  isDemo: true;
}

export interface ResolvedFindingTarget {
  concept: Concept;
  ids: string[];
  primarySystem: SystemId;
}

export interface ReconciledSelection {
  selectedIds: string[];
  selectedConcept: Concept | null;
  selectedPartId: string | null;
  focusIds: string[] | undefined;
  isolate: boolean;
  ghost: boolean;
  totalConceptParts: number;
}

export interface IsolationSnapshot {
  visible: SystemId[];
  hidden: string[] | undefined;
}

export interface IsolationOrigin {
  kind: 'structure' | 'finding' | 'event' | 'prescription';
  label: string;
}

export interface TimelineFilterSnapshot {
  startDate: string;
  endDate: string;
  activePreset: TimelinePresetId;
  activeCategory: TimelineCategory | 'all';
  sortOrder: TimelineSortOrder;
}

export interface ClinicalNavEntry {
  kind: 'anatomy' | 'finding' | 'timeline';
  label: string;
  selectedConcept: Concept | null;
  selectedPartId: string | null;
  selectedIds: string[];
  activeFindingId: string | null;
  activeEventId: string | null;
  isolate: boolean;
  visible: SystemId[];
  hidden: string[] | undefined;
  isolationSnapshot: IsolationSnapshot | null;
  isolationOrigin: IsolationOrigin | null;
}

/**
 * Clearly labelled fictional demonstration patient record for UI preview.
 * Do not substitute real patient information here.
 */
export const DEMO_PATIENT: PatientProfile = {
  id: 'MS-DEMO-0419',
  name: 'Aarav Mehta',
  age: 42,
  gender: 'Male',
  sex: 'male',
  bloodGroup: 'O+',
  allergies: ['Penicillin (rash)', 'Iodinated contrast (mild urticaria)'],
  department: 'Internal Medicine (Demo)',
  attending: 'Dr. R. Nair (Fictional)',
  lastUpdated: '2026-11-18',
  isDemo: true,
};

/**
 * Demonstration timeline events for male demo patient MS-DEMO-0419 (Aarav Mehta).
 * Fictional placeholder data only — no real diagnoses, clinical advice, or prescriptions.
 */
export const DEMO_TIMELINE_EVENTS: ClinicalEvent[] = [
  {
    id: 'evt-01',
    date: '2024-06-12',
    title: 'Baseline wellness intake',
    kind: 'visit',
    category: 'consultation',
    attention: 'routine',
    department: 'Primary Care',
    clinician: 'Dr. R. Nair (Fictional)',
    summary: 'Fictional baseline consultation created to demonstrate chronological spacing on the patient timeline.',
    observations: [
      'Initial demo profile and allergy banner recorded for interface testing.',
      'No active clinical concerns logged in this placeholder intake note.',
    ],
    followUpNote: 'Placeholder annual review scheduled in fictional chart timeline.',
    isDemo: true,
  },
  {
    id: 'evt-02',
    date: '2025-01-19',
    title: 'Routine laboratory panel',
    kind: 'lab',
    category: 'investigation',
    attention: 'routine',
    department: 'Clinical Pathology',
    clinician: 'Lab Demo Team (Fictional)',
    summary: 'Placeholder investigation entry representing archived blood work from an earlier encounter.',
    observations: [
      'Fictional baseline panel archived for chart timeline preview only.',
      'No diagnostic interpretation or real laboratory values are stored.',
    ],
    isDemo: true,
  },
  {
    id: 'evt-03',
    date: '2025-08-04',
    title: 'Orthopedic consultation & L1 marker',
    kind: 'visit',
    category: 'finding',
    attention: 'review',
    department: 'Orthopedics',
    clinician: 'Dr. K. Verma (Fictional)',
    regionLabel: 'Lumbar spine — L1 vertebra (demo)',
    findingId: 'finding-lumbar',
    summary: 'Demonstration outpatient note linking a fictional low/stable musculoskeletal marker to L1 vertebra.',
    observations: [
      'Corresponds to the green low/stable demo highlight on L1 vertebra.',
      'Intended solely to preview timeline-to-anatomy linking.',
    ],
    followUpNote: 'Routine observation entry (fictional demo chart).',
    isDemo: true,
  },
  {
    id: 'evt-04',
    date: '2026-02-14',
    title: 'Thoracic imaging study logged',
    kind: 'imaging',
    category: 'investigation',
    attention: 'review',
    department: 'Diagnostic Radiology',
    clinician: 'Dr. P. Rao (Fictional)',
    regionLabel: 'Bilateral lungs (demo)',
    findingId: 'finding-pulmonary',
    summary: 'Placeholder imaging record paired with the fictional moderate-severity bilateral lung marker.',
    observations: [
      'Linked to both right and left lung meshes in the male reference atlas.',
      'Structured DICOM/report integration is outside this demo build.',
    ],
    followUpNote: 'Review note logged for demo timeline inspection.',
    isDemo: true,
  },
  {
    id: 'evt-05',
    date: '2026-05-27',
    title: 'Internal medicine follow-up',
    kind: 'note',
    category: 'follow-up',
    attention: 'routine',
    department: 'Internal Medicine',
    clinician: 'Dr. R. Nair (Fictional)',
    summary: 'Sample follow-up progress note demonstrating chronological continuity between imaging and priority checks.',
    observations: [
      'Fictional interim review logged with no changes to demo record.',
      'Illustrates how routine follow-up notes appear in Case Details.',
    ],
    isDemo: true,
  },
  {
    id: 'evt-06',
    date: '2026-09-09',
    title: 'Cardiopulmonary priority check',
    kind: 'procedure',
    category: 'finding',
    attention: 'alert',
    department: 'Cardiology Clinic',
    clinician: 'Dr. A. Kapoor (Fictional)',
    regionLabel: 'Heart / Thorax (demo)',
    findingId: 'finding-cardiac',
    summary: 'Fictional high-severity demonstration entry illustrating red emphasis and explicit Focus in 3D navigation.',
    observations: [
      'Linked to the multi-system heart marker (cardiac, arterial, venous components).',
      'Fictional record for Stage 2/Stage 3 interface testing only.',
    ],
    followUpNote: 'Priority follow-up placeholder in fictional demonstration record.',
    isDemo: true,
  },
  {
    id: 'evt-07',
    date: '2026-11-18',
    title: 'Care plan & chart reconciliation',
    kind: 'medication',
    category: 'treatment',
    attention: 'routine',
    department: 'Outpatient Pharmacy',
    clinician: 'Care Team Demo (Fictional)',
    summary: 'Placeholder entry marking the latest fictional chart update. No prescriptions or medication orders are generated.',
    observations: [
      'Demonstrates the Treatment category without listing real drugs or dosages.',
      'Allergy banner remains displayed as a fictional safety indicator.',
    ],
    followUpNote: 'Demo record last updated Nov 18, 2026.',
    isDemo: true,
  },
];

/**
 * Distinct demonstration timeline events for female demo patient MS-DEMO-0420 (Meera Iyer).
 * Keeps evt-03, evt-04, evt-06 aligned with DEMO_CLINICAL_FINDINGS while presenting
 * an independent fictional history. No real diagnoses, advice, or prescriptions.
 */
export const DEMO_TIMELINE_EVENTS_FEMALE: ClinicalEvent[] = [
  {
    id: 'evt-01',
    date: '2024-09-18',
    title: 'New patient consultation',
    kind: 'visit',
    category: 'consultation',
    attention: 'routine',
    department: 'Internal Medicine',
    clinician: 'Dr. S. Menon (Fictional)',
    summary: 'Fictional onboarding consultation for demo profile MS-DEMO-0420 (Meera Iyer).',
    observations: [
      'Recorded fictional baseline demographics and allergy notice.',
      'Initial female reference atlas paired for demonstration preview.',
    ],
    followUpNote: 'Annual wellness placeholder logged in demo history.',
    isDemo: true,
  },
  {
    id: 'evt-02',
    date: '2025-03-11',
    title: 'Preventive lab screening entry',
    kind: 'lab',
    category: 'investigation',
    attention: 'routine',
    department: 'Clinical Pathology',
    clinician: 'Lab Demo Team (Fictional)',
    summary: 'Placeholder screening record demonstrating chronological filtering on the female demo profile.',
    observations: [
      'Archived fictional panel entry for UI layout testing.',
      'No real laboratory values or diagnostic outputs included.',
    ],
    isDemo: true,
  },
  {
    id: 'evt-03',
    date: '2025-08-04',
    title: 'Spine clinic baseline review',
    kind: 'visit',
    category: 'finding',
    attention: 'review',
    department: 'Orthopedics',
    clinician: 'Dr. N. Kulkarni (Fictional)',
    regionLabel: 'Lumbar vertebra 1 (female demo)',
    findingId: 'finding-lumbar',
    summary: 'Fictional low/stable demonstration note linked to L1 vertebra in the female reference atlas.',
    observations: [
      'Verified mapping against HRA:lumbar_vertebra_1 (HRAF0855).',
      'Preview-only marker with no diagnostic significance.',
    ],
    followUpNote: 'Routine observation logged in fictional chart.',
    isDemo: true,
  },
  {
    id: 'evt-04',
    date: '2026-02-14',
    title: 'Chest imaging reference entry',
    kind: 'imaging',
    category: 'investigation',
    attention: 'review',
    department: 'Diagnostic Radiology',
    clinician: 'Dr. M. Das (Fictional)',
    regionLabel: 'Bilateral lungs (female demo)',
    findingId: 'finding-pulmonary',
    summary: 'Placeholder thoracic imaging note linked to right and left lungs in the female atlas.',
    observations: [
      'Verified mapping against HRA:lungs_R and HRA:left_lungs_L.',
      'No clinical imaging files or diagnostic impressions are included.',
    ],
    followUpNote: 'Follow-up note placeholder created for timeline preview.',
    isDemo: true,
  },
  {
    id: 'evt-05',
    date: '2026-06-30',
    title: 'Mid-year follow-up summary',
    kind: 'note',
    category: 'follow-up',
    attention: 'routine',
    department: 'Internal Medicine',
    clinician: 'Dr. S. Menon (Fictional)',
    summary: 'Fictional mid-year follow-up note showing routine encounter spacing on Meera Iyer’s timeline.',
    observations: [
      'Chart status reviewed for demo interface verification.',
      'No treatment changes or clinical orders recorded.',
    ],
    isDemo: true,
  },
  {
    id: 'evt-06',
    date: '2026-09-09',
    title: 'Cardiology priority marker review',
    kind: 'procedure',
    category: 'finding',
    attention: 'alert',
    department: 'Cardiology Clinic',
    clinician: 'Dr. T. Sen (Fictional)',
    regionLabel: 'Heart (female demo)',
    findingId: 'finding-cardiac',
    summary: 'Fictional high-severity demonstration entry mapped to the female heart model (HRA:heart).',
    observations: [
      'Verified mapping against HRA:heart (14 cardiac meshes, HRAF0615).',
      'Use Focus in 3D for explicit user-controlled camera navigation.',
    ],
    followUpNote: 'Priority review placeholder in fictional record.',
    isDemo: true,
  },
  {
    id: 'evt-07',
    date: '2026-11-18',
    title: 'Outpatient care-plan check-in',
    kind: 'medication',
    category: 'treatment',
    attention: 'routine',
    department: 'Outpatient Clinic',
    clinician: 'Care Team Demo (Fictional)',
    summary: 'Placeholder care-plan reconciliation entry. No prescriptions, drugs, or clinical recommendations are generated.',
    observations: [
      'Confirms Treatment category rendering on the female demo timeline.',
      'All entries are fictional and strictly demonstrative.',
    ],
    followUpNote: 'Demo record last updated Nov 18, 2026.',
    isDemo: true,
  },
];

/**
 * Optional read-only demo annotations matched by verified concept IDs from public/models/atlas.json.
 */
export const DEMO_REGION_NOTES: DemoRegionNote[] = [
  {
    conceptId: 'FMA7088',
    label: 'Priority review marker (demo)',
    attention: 'alert',
    note: 'Linked to fictional encounter MS-DEMO-0419 / 2026-09-09 for interface preview only.',
  },
  {
    conceptId: 'FMA7309',
    label: 'Imaging reference marker (demo)',
    attention: 'review',
    note: 'Linked to fictional imaging entry 2026-02-14 for interface preview only.',
  },
  {
    conceptId: 'FMA7310',
    label: 'Imaging reference marker (demo)',
    attention: 'review',
    note: 'Linked to fictional imaging entry 2026-02-14 for interface preview only.',
  },
  {
    conceptId: 'FMA13072',
    label: 'Follow-up region marker (demo)',
    attention: 'review',
    note: 'Linked to fictional orthopedic consultation 2025-08-04 for interface preview only.',
  },
  {
    conceptId: 'FMA9921',
    label: 'Follow-up region marker (demo)',
    attention: 'review',
    note: 'Linked to fictional orthopedic consultation 2025-08-04 for interface preview only.',
  },
];

/**
 * Separate fictional female demonstration patient record for URL-synced Male/Female preview.
 * DEMO_PATIENT (Aarav Mehta, Male) above remains completely unchanged.
 */
export const DEMO_PATIENT_FEMALE: PatientProfile = {
  id: 'MS-DEMO-0420',
  name: 'Meera Iyer',
  age: 38,
  gender: 'Female',
  sex: 'female',
  bloodGroup: 'A+',
  allergies: ['Sulfa antibiotics (mild rash)'],
  department: 'Internal Medicine (Demo)',
  attending: 'Dr. S. Menon (Fictional)',
  lastUpdated: '2026-11-18',
  isDemo: true,
};

/**
 * Read-only demo annotations matched by verified concept IDs from public/models/atlas-female.json.
 */
export const DEMO_REGION_NOTES_FEMALE: DemoRegionNote[] = [
  {
    conceptId: 'HRA:heart',
    label: 'Priority review marker (demo)',
    attention: 'alert',
    note: 'Linked to fictional encounter MS-DEMO-0420 / 2026-09-09 for interface preview only.',
  },
  {
    conceptId: 'HRA:lungs_R',
    label: 'Imaging reference marker (demo)',
    attention: 'review',
    note: 'Linked to fictional imaging entry 2026-02-14 for interface preview only.',
  },
  {
    conceptId: 'HRA:left_lungs_L',
    label: 'Imaging reference marker (demo)',
    attention: 'review',
    note: 'Linked to fictional imaging entry 2026-02-14 for interface preview only.',
  },
  {
    conceptId: 'HRA:lumbar_vertebra_1',
    label: 'Follow-up region marker (demo)',
    attention: 'review',
    note: 'Linked to fictional orthopedic consultation 2025-08-04 for interface preview only.',
  },
];

export function readSexFromSearch(search: string): Sex {
  return new URLSearchParams(search).get('body') === 'female' ? 'female' : 'male';
}

export function getDemoPatient(sex: Sex): PatientProfile {
  return sex === 'female' ? DEMO_PATIENT_FEMALE : DEMO_PATIENT;
}

export function getDemoRegionNotes(sex: Sex): DemoRegionNote[] {
  return sex === 'female' ? DEMO_REGION_NOTES_FEMALE : DEMO_REGION_NOTES;
}

export function getDemoTimelineEvents(sex: Sex): ClinicalEvent[] {
  return sex === 'female' ? DEMO_TIMELINE_EVENTS_FEMALE : DEMO_TIMELINE_EVENTS;
}

/**
 * Fictional Stage 2 demonstration findings mapped to verified concept and part IDs
 * across both atlas.json (male) and atlas-female.json (female).
 * Do not treat these as real diagnoses, clinical advice, or prescriptions.
 */
export const DEMO_CLINICAL_FINDINGS: ClinicalFinding[] = [
  {
    id: 'finding-cardiac',
    title: 'Cardiac review marker',
    severity: 'high',
    updatedDate: '2026-09-09',
    department: 'Cardiology Clinic',
    summary: 'Fictional high-severity demonstration marker linked to the heart for Stage 2 3D highlighting only.',
    eventId: 'evt-06',
    targets: {
      male: {
        conceptIds: ['FMA7088'],
        partIds: ['FJ2417'],
        primarySystem: 'cardiac',
      },
      female: {
        conceptIds: ['HRA:heart'],
        partIds: ['HRAF0615'],
        primarySystem: 'cardiac',
      },
    },
    isDemo: true,
  },
  {
    id: 'finding-pulmonary',
    title: 'Bilateral lung imaging note',
    severity: 'moderate',
    updatedDate: '2026-02-14',
    department: 'Diagnostic Radiology',
    summary: 'Fictional moderate-severity demonstration marker spanning both right and left lungs simultaneously.',
    eventId: 'evt-04',
    targets: {
      male: {
        conceptIds: ['FMA7309', 'FMA7310'],
        partIds: ['FJ2449', 'FJ2441'],
        primarySystem: 'respiratory',
      },
      female: {
        conceptIds: ['HRA:lungs_R', 'HRA:left_lungs_L'],
        primarySystem: 'respiratory',
      },
    },
    isDemo: true,
  },
  {
    id: 'finding-lumbar',
    title: 'Lumbar vertebra baseline note',
    severity: 'low',
    updatedDate: '2025-08-04',
    department: 'Orthopedics',
    summary: 'Fictional low/stable demonstration marker attached to L1 vertebra for interface preview only.',
    eventId: 'evt-03',
    targets: {
      male: {
        conceptIds: ['FMA13072'],
        partIds: ['FJ3157'],
        primarySystem: 'skeletal',
      },
      female: {
        conceptIds: ['HRA:lumbar_vertebra_1'],
        partIds: ['HRAF0855'],
        primarySystem: 'skeletal',
      },
    },
    isDemo: true,
  },
];

export const CORE_SYSTEM_ORDER: readonly SystemId[] = [
  'skeletal',
  'muscular',
  'nervous',
  'cardiac',
  'arterial',
  'venous',
  'respiratory',
  'digestive',
  'urinary',
  'lymphatic',
  'endocrine',
  'reproductive',
  'integumentary',
  'connective',
  'sensory',
];

export const CARDIOVASCULAR_SYSTEMS: readonly SystemId[] = ['cardiac', 'arterial', 'venous'];

export const SEVERITY_RANK: Record<ClinicalSeverity, number> = {
  low: 1,
  moderate: 2,
  high: 3,
};

export const SEVERITY_LABELS: Record<ClinicalSeverity, string> = {
  high: 'High',
  moderate: 'Moderate',
  low: 'Low / stable',
};

export const DEFAULT_TIMELINE_START = '2024-01-01';
export const DEFAULT_TIMELINE_END = '2026-12-31';

export const EVENT_KIND_LABELS: Record<ClinicalEventKind, string> = {
  visit: 'Visit',
  imaging: 'Imaging',
  lab: 'Lab',
  procedure: 'Assessment',
  medication: 'Medication',
  note: 'Note',
};

export const TIMELINE_CATEGORY_ORDER: readonly TimelineCategory[] = [
  'consultation',
  'investigation',
  'finding',
  'treatment',
  'follow-up',
];

export const TIMELINE_CATEGORY_LABELS: Record<TimelineCategory, string> = {
  consultation: 'Consultation',
  investigation: 'Investigation',
  finding: 'Clinical finding',
  treatment: 'Treatment',
  'follow-up': 'Follow-up',
};

export const TIMELINE_PRESET_LABELS: Record<Exclude<TimelinePresetId, 'custom'>, string> = {
  all: 'All',
  '6m': '6 mo',
  '1y': '1 yr',
  '2026': '2026',
};

export const ATTENTION_LABELS: Record<ClinicalAttention, string> = {
  routine: 'Routine',
  review: 'Review',
  alert: 'Priority',
};

function addUtcMonths(isoDate: string, monthsDelta: number): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1 + monthsDelta, parts[2]));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Computes deterministic date bounds for quick timeline presets anchored to the
 * demo chart's lastUpdated date so presets always remain meaningful regardless of clock date.
 */
export function getDatePresetRange(
  preset: Exclude<TimelinePresetId, 'custom'>,
  anchorIsoDate: string,
): { start: string; end: string } {
  if (preset === 'all') return { start: DEFAULT_TIMELINE_START, end: DEFAULT_TIMELINE_END };
  if (preset === '2026') return { start: '2026-01-01', end: '2026-12-31' };
  const end = anchorIsoDate || DEFAULT_TIMELINE_END;
  if (preset === '6m') return { start: addUtcMonths(end, -6), end };
  return { start: addUtcMonths(end, -12), end };
}

/**
 * Filters timeline events by date bounds and category and sorts chronologically
 * with a deterministic id tie-breaker for same-day entries.
 */
export function filterAndSortTimelineEvents(
  events: readonly ClinicalEvent[],
  options: {
    startDate?: string;
    endDate?: string;
    category?: TimelineCategory | 'all';
    sortOrder?: TimelineSortOrder;
  },
): ClinicalEvent[] {
  const { startDate, endDate, category = 'all', sortOrder = 'asc' } = options;
  return events
    .filter((event) => {
      if (startDate && event.date < startDate) return false;
      if (endDate && event.date > endDate) return false;
      if (category !== 'all' && event.category !== category) return false;
      return true;
    })
    .sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      const cmp = dateCmp !== 0 ? dateCmp : a.id.localeCompare(b.id);
      return sortOrder === 'desc' ? -cmp : cmp;
    });
}

export function formatClinicalDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/**
 * Returns core 15 systems present in the loaded atlas followed by any dataset-specific
 * systems (e.g. brain, donor-muscle, pregnancy in the female dataset).
 */
export function getOrderedSystems(atlas: Atlas | null): {
  id: SystemId;
  name: string;
  color: string;
  description: string;
  count: number;
  isDatasetExtra: boolean;
}[] {
  if (!atlas) return [];
  const counts = new Map<SystemId, number>();
  for (const part of atlas.parts) {
    counts.set(part.system, (counts.get(part.system) ?? 0) + 1);
  }
  const byId = new Map(SYSTEMS.map((sys) => [sys.id, sys]));
  const coreSet = new Set<SystemId>(CORE_SYSTEM_ORDER);
  const result: {
    id: SystemId;
    name: string;
    color: string;
    description: string;
    count: number;
    isDatasetExtra: boolean;
  }[] = [];

  for (const id of CORE_SYSTEM_ORDER) {
    const count = counts.get(id) ?? 0;
    const sys = byId.get(id);
    if (count > 0 && sys) result.push({ ...sys, count, isDatasetExtra: false });
  }
  for (const sys of SYSTEMS) {
    if (coreSet.has(sys.id)) continue;
    const count = counts.get(sys.id) ?? 0;
    if (count > 0) result.push({ ...sys, count, isDatasetExtra: true });
  }
  return result;
}

function expandFindingPartIds(atlas: Atlas, finding: ClinicalFinding): string[] {
  const sex: Sex = atlas.sex ?? 'male';
  const spec = finding.targets[sex];
  if (!spec) return [];
  const validParts = new Set(atlas.parts.map((p) => p.id));
  const conceptMap = new Map(atlas.concepts.map((c) => [c.id, c]));
  const ids = new Set<string>();

  for (const conceptId of spec.conceptIds) {
    const concept = conceptMap.get(conceptId);
    if (concept) {
      for (const elId of concept.elements) {
        if (validParts.has(elId)) ids.add(elId);
      }
    }
  }
  if (spec.partIds) {
    for (const partId of spec.partIds) {
      if (validParts.has(partId)) ids.add(partId);
    }
  }
  return Array.from(ids);
}

/**
 * Expands active findings to a verified partId -> highest ClinicalSeverity map.
 */
export function resolveConditionHighlights(
  atlas: Atlas | null,
  findings: readonly ClinicalFinding[],
): Record<string, ClinicalSeverity> {
  if (!atlas || !findings.length) return {};
  const map: Record<string, ClinicalSeverity> = {};
  for (const finding of findings) {
    const ids = expandFindingPartIds(atlas, finding);
    for (const id of ids) {
      const existing = map[id];
      if (!existing || SEVERITY_RANK[finding.severity] > SEVERITY_RANK[existing]) {
        map[id] = finding.severity;
      }
    }
  }
  return map;
}

/**
 * Resolves a single clinical finding to its selectable Concept, verified part IDs,
 * and primary SystemId in the loaded atlas.
 */
export function resolveFindingTarget(
  atlas: Atlas | null,
  finding: ClinicalFinding,
): ResolvedFindingTarget | null {
  if (!atlas) return null;
  const sex: Sex = atlas.sex ?? 'male';
  const spec = finding.targets[sex];
  if (!spec) return null;
  const ids = expandFindingPartIds(atlas, finding);
  if (!ids.length) return null;

  const conceptMap = new Map(atlas.concepts.map((c) => [c.id, c]));
  const primaryConcept =
    spec.conceptIds.map((cid) => conceptMap.get(cid)).find((c): c is Concept => !!c) ?? null;
  const concept: Concept = {
    id:
      spec.conceptIds.length === 1 && primaryConcept
        ? primaryConcept.id
        : `FINDING:${finding.id}`,
    name:
      spec.conceptIds.length === 1 && primaryConcept
        ? primaryConcept.name
        : finding.title,
    elements: ids,
  };
  return {
    concept,
    ids,
    primarySystem: spec.primarySystem,
  };
}

/**
 * Strictly resolves a timeline event's anatomical target against the loaded atlas's sex.
 * Never falls back to IDs from the opposite atlas.
 */
export function resolveEventAnatomyTarget(
  atlas: Atlas | null,
  event: ClinicalEvent | null,
): ResolvedFindingTarget | null {
  if (!atlas || !event) return null;
  const sex: Sex = atlas.sex ?? 'male';
  const spec =
    event.targets?.[sex] ??
    (event.findingId
      ? DEMO_CLINICAL_FINDINGS.find((f) => f.id === event.findingId)?.targets[sex]
      : undefined);
  if (!spec) return null;

  const validParts = new Set(atlas.parts.map((p) => p.id));
  const conceptMap = new Map(atlas.concepts.map((c) => [c.id, c]));
  const ids = new Set<string>();

  for (const conceptId of spec.conceptIds) {
    const concept = conceptMap.get(conceptId);
    if (concept) {
      for (const elId of concept.elements) {
        if (validParts.has(elId)) ids.add(elId);
      }
    }
  }
  if (spec.partIds) {
    for (const partId of spec.partIds) {
      if (validParts.has(partId)) ids.add(partId);
    }
  }
  const verifiedIds = Array.from(ids);
  if (!verifiedIds.length) return null;

  const primaryConcept =
    spec.conceptIds.map((cid) => conceptMap.get(cid)).find((c): c is Concept => !!c) ?? null;
  const concept: Concept = {
    id:
      spec.conceptIds.length === 1 && primaryConcept
        ? primaryConcept.id
        : event.findingId
          ? `FINDING:${event.findingId}`
          : `EVENT:${event.id}`,
    name:
      spec.conceptIds.length === 1 && primaryConcept
        ? primaryConcept.name
        : event.regionLabel ?? event.title,
    elements: verifiedIds,
  };
  return {
    concept,
    ids: verifiedIds,
    primarySystem: spec.primarySystem,
  };
}

/**
 * Returns timeline events whose verified anatomical target for the loaded atlas overlaps
 * the currently selected structure/parts, sorted chronologically (asc) with a deterministic
 * id tie-breaker.
 */
export function getEventsForSelection(
  events: readonly ClinicalEvent[],
  atlas: Atlas | null,
  selectedConcept: Concept | null,
  selectedPartId: string | null,
  selectedIds: readonly string[],
): ClinicalEvent[] {
  if (!atlas || (!selectedConcept && !selectedPartId && !selectedIds.length)) return [];
  const selectedSet = new Set(selectedIds);
  if (selectedPartId) selectedSet.add(selectedPartId);
  return events
    .filter((event) => {
      const target = resolveEventAnatomyTarget(atlas, event);
      if (!target) return false;
      if (selectedConcept && target.concept.id === selectedConcept.id) return true;
      return target.ids.some((id) => selectedSet.has(id));
    })
    .sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      return dateCmp !== 0 ? dateCmp : a.id.localeCompare(b.id);
    });
}

/**
 * Returns only clinical findings whose verified anatomical target for the loaded atlas
 * matches the currently selected structure/parts. Never returns unrelated findings.
 */
export function getFindingsForSelection(
  findings: readonly ClinicalFinding[],
  atlas: Atlas | null,
  selectedConcept: Concept | null,
  selectedPartId: string | null,
  selectedIds: readonly string[],
): ClinicalFinding[] {
  if (!atlas || (!selectedConcept && !selectedPartId && !selectedIds.length)) return [];
  const selectedSet = new Set(selectedIds);
  if (selectedPartId) selectedSet.add(selectedPartId);
  return findings.filter((finding) => {
    const target = resolveFindingTarget(atlas, finding);
    if (!target) return false;
    if (selectedConcept && target.concept.id === selectedConcept.id) return true;
    return target.ids.some((id) => selectedSet.has(id));
  });
}

/**
 * Returns all timeline events linked to a clinical finding (via event.findingId or
 * finding.eventId), deduplicated and sorted chronologically (asc).
 */
export function getEventsForFinding(
  events: readonly ClinicalEvent[],
  finding: ClinicalFinding | null,
): ClinicalEvent[] {
  if (!finding) return [];
  return events
    .filter((event) => event.findingId === finding.id || (!!finding.eventId && event.id === finding.eventId))
    .sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      return dateCmp !== 0 ? dateCmp : a.id.localeCompare(b.id);
    });
}

/**
 * Returns the clinical finding linked to a timeline event, if one exists.
 */
export function getFindingForEvent(
  findings: readonly ClinicalFinding[],
  event: ClinicalEvent | null,
): ClinicalFinding | null {
  if (!event) return null;
  if (event.findingId) {
    return findings.find((f) => f.id === event.findingId) ?? null;
  }
  return findings.find((f) => f.eventId === event.id) ?? null;
}

/**
 * Compares two navigation entries to prevent duplicate consecutive history items.
 */
export function sameNavContext(a: ClinicalNavEntry | null, b: ClinicalNavEntry | null): boolean {
  if (!a || !b) return false;
  return (
    a.kind === b.kind &&
    (a.selectedConcept?.id ?? null) === (b.selectedConcept?.id ?? null) &&
    a.activeFindingId === b.activeFindingId &&
    a.activeEventId === b.activeEventId &&
    a.isolate === b.isolate
  );
}

/**
 * Pushes a context snapshot onto a bounded Back navigation stack while skipping
 * identical consecutive states.
 */
export function pushNavHistory(
  stack: readonly ClinicalNavEntry[],
  entry: ClinicalNavEntry,
  maxSize = 12,
): ClinicalNavEntry[] {
  const prev = stack.length ? stack[stack.length - 1] : null;
  if (sameNavContext(prev, entry)) return [...stack];
  const next = [...stack, entry];
  return next.length > maxSize ? next.slice(next.length - maxSize) : next;
}

/**
 * Safely reconciles selection, concept, active part ID, focus, isolate, and ghost states
 * after system visibility changes:
 * - Never allows a hidden-system part to remain in selectedIds or focusIds (preventing leak).
 * - Preserves partial selection for multi-system structures (e.g. Heart) while >= 1 part remains visible.
 * - Clears selection, isolate, ghost, and focus only when zero parts remain visible.
 */
export function reconcileSelectionForSystems(
  atlas: Atlas | null,
  selectedIds: readonly string[],
  selectedConcept: Concept | null,
  selectedPartId: string | null,
  focusIds: readonly string[] | undefined,
  nextVisibleSystems: readonly SystemId[],
  hiddenIds: readonly string[] | undefined,
  isolate: boolean,
  ghost: boolean,
): ReconciledSelection {
  if (!atlas || (!selectedIds.length && !selectedConcept)) {
    return {
      selectedIds: [],
      selectedConcept: null,
      selectedPartId: null,
      focusIds: undefined,
      isolate: false,
      ghost: false,
      totalConceptParts: 0,
    };
  }

  const partMap = new Map<string, Part>();
  for (const part of atlas.parts) partMap.set(part.id, part);

  const visibleSet = new Set<SystemId>(nextVisibleSystems);
  const hiddenSet = new Set<string>(hiddenIds ?? []);
  const isPartVisible = (id: string) => {
    const part = partMap.get(id);
    return !!part && visibleSet.has(part.system) && !hiddenSet.has(id);
  };

  // Evaluate against the concept's full element set when available so toggling a
  // hidden system back ON can restore only currently-visible members cleanly,
  // while never re-exposing components whose systems remain hidden.
  const sourceIds = selectedIds.length ? selectedIds : selectedConcept?.elements ?? [];
  const totalConceptParts = selectedConcept?.elements.length ?? sourceIds.length;
  const remainingIds = sourceIds.filter(isPartVisible);

  if (!remainingIds.length) {
    return {
      selectedIds: [],
      selectedConcept: null,
      selectedPartId: null,
      focusIds: undefined,
      isolate: false,
      ghost: false,
      totalConceptParts: 0,
    };
  }

  const remainingFocus = focusIds?.length ? focusIds.filter(isPartVisible) : undefined;
  const nextPartId =
    selectedPartId && remainingIds.includes(selectedPartId)
      ? selectedPartId
      : remainingIds[0];

  // Clear ghost when no other systems remain visible to ghost against,
  // and keep isolate safe by scoping it strictly to remaining visible IDs.
  const otherVisibleExists = atlas.parts.some(
    (part) => visibleSet.has(part.system) && !hiddenSet.has(part.id) && !remainingIds.includes(part.id),
  );
  const nextGhost = !isolate && ghost && otherVisibleExists;
  const nextIsolate = isolate;

  return {
    selectedIds: remainingIds,
    selectedConcept,
    selectedPartId: nextPartId,
    focusIds: remainingFocus && remainingFocus.length ? remainingFocus : undefined,
    isolate: nextIsolate,
    ghost: nextGhost,
    totalConceptParts,
  };
}

/**
 * Captures a defensive copy of the active system visibility and per-part hidden list
 * right before entering Anatomical Isolation Mode.
 */
export function captureIsolationSnapshot(
  visible: readonly SystemId[],
  hidden?: readonly string[],
): IsolationSnapshot {
  return {
    visible: [...visible],
    hidden: hidden && hidden.length ? [...hidden] : undefined,
  };
}

/**
 * Returns a defensive copy of the pre-isolation visibility state (or the current
 * visibility state if no snapshot exists) so Restore Full Body never enables hidden systems.
 */
export function restoreIsolationSnapshot(
  snapshot: IsolationSnapshot | null,
  fallbackVisible: readonly SystemId[],
  fallbackHidden?: readonly string[],
): IsolationSnapshot {
  return snapshot
    ? {
        visible: [...snapshot.visible],
        hidden: snapshot.hidden && snapshot.hidden.length ? [...snapshot.hidden] : undefined,
      }
    : {
        visible: [...fallbackVisible],
        hidden: fallbackHidden && fallbackHidden.length ? [...fallbackHidden] : undefined,
      };
}

export interface PatientOverviewMetrics {
  totalFindings: number;
  severityCounts: Record<ClinicalSeverity, number>;
  totalEvents: number;
  filteredEventsCount: number;
  eventsByCategory: Record<TimelineCategory, number>;
  earliestEvent: ClinicalEvent | null;
  mostRecentEvent: ClinicalEvent | null;
  hasExplicitStatusField: boolean;
}

export interface FindingTrendPoint {
  event: ClinicalEvent;
  finding: ClinicalFinding;
  regionLabel: string;
}

export interface YearEventBucket {
  year: string;
  total: number;
  findingEvents: number;
}

export interface ClinicalTrendsSummary {
  points: FindingTrendPoint[];
  eventsByYear: YearEventBucket[];
  hasLongitudinalTrend: boolean;
  insufficientTrendReason: string;
}

export interface AnatomicalSystemBucket {
  system: SystemId;
  findingCount: number;
  meshCount: number;
  findings: ClinicalFinding[];
  severities: Record<ClinicalSeverity, number>;
}

export interface AnatomicalRegionBucket {
  key: string;
  concept: Concept;
  system: SystemId;
  meshCount: number;
  findingCount: number;
  findings: ClinicalFinding[];
  highestSeverity: ClinicalSeverity;
}

export interface AnatomicalDistributionSummary {
  bySystem: AnatomicalSystemBucket[];
  byRegion: AnatomicalRegionBucket[];
  mappedFindingsCount: number;
  unmappedFindings: ClinicalFinding[];
}

/**
 * Computes strictly dynamic summary counts for the selected patient's recorded
 * findings and timeline events. Reports whether findings explicitly carry a status field
 * so the UI never fabricates unsupported status groupings.
 */
export function computePatientOverviewMetrics(
  findings: readonly ClinicalFinding[],
  events: readonly ClinicalEvent[],
  filteredEvents: readonly ClinicalEvent[],
): PatientOverviewMetrics {
  const severityCounts: Record<ClinicalSeverity, number> = { high: 0, moderate: 0, low: 0 };
  let hasExplicitStatusField = false;

  for (const finding of findings) {
    severityCounts[finding.severity] += 1;
    if (
      'status' in finding &&
      typeof (finding as unknown as { status?: unknown }).status === 'string' &&
      ((finding as unknown as { status: string }).status).trim().length > 0
    ) {
      hasExplicitStatusField = true;
    }
  }

  const eventsByCategory: Record<TimelineCategory, number> = {
    consultation: 0,
    investigation: 0,
    finding: 0,
    treatment: 0,
    'follow-up': 0,
  };
  for (const event of events) {
    eventsByCategory[event.category] += 1;
  }

  const sortedAsc = [...events].sort((a, b) => {
    const cmp = a.date.localeCompare(b.date);
    return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
  });

  return {
    totalFindings: findings.length,
    severityCounts,
    totalEvents: events.length,
    filteredEventsCount: filteredEvents.length,
    eventsByCategory,
    earliestEvent: sortedAsc.length ? sortedAsc[0] : null,
    mostRecentEvent: sortedAsc.length ? sortedAsc[sortedAsc.length - 1] : null,
    hasExplicitStatusField,
  };
}

/**
 * Builds chronological finding-event pairs and event-by-year buckets strictly from
 * recorded timeline data. Flags hasLongitudinalTrend = true ONLY when at least one
 * finding has >= 2 distinct dated events, preventing fabricated progression claims.
 */
export function computeClinicalTrends(
  findings: readonly ClinicalFinding[],
  events: readonly ClinicalEvent[],
): ClinicalTrendsSummary {
  const findingById = new Map(findings.map((f) => [f.id, f]));
  const points: FindingTrendPoint[] = [];
  const occurrenceCounts = new Map<string, number>();
  const yearMap = new Map<string, YearEventBucket>();

  const sortedAsc = [...events].sort((a, b) => {
    const cmp = a.date.localeCompare(b.date);
    return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
  });

  for (const event of sortedAsc) {
    const year = event.date.slice(0, 4);
    const bucket = yearMap.get(year) ?? { year, total: 0, findingEvents: 0 };
    bucket.total += 1;

    const linkedFinding =
      (event.findingId ? findingById.get(event.findingId) : undefined) ??
      findings.find((f) => f.eventId === event.id);

    if (linkedFinding) {
      bucket.findingEvents += 1;
      occurrenceCounts.set(linkedFinding.id, (occurrenceCounts.get(linkedFinding.id) ?? 0) + 1);
      points.push({
        event,
        finding: linkedFinding,
        regionLabel: event.regionLabel ?? linkedFinding.title,
      });
    }

    yearMap.set(year, bucket);
  }

  const hasLongitudinalTrend = Array.from(occurrenceCounts.values()).some((count) => count >= 2);
  const insufficientTrendReason = hasLongitudinalTrend
    ? ''
    : points.length === 0
      ? 'No finding-linked timeline events are recorded in this dataset.'
      : 'Each recorded finding appears only once in the demonstration history — insufficient longitudinal data to show clinical improvement, deterioration, or disease progression.';

  return {
    points,
    eventsByYear: Array.from(yearMap.values()).sort((a, b) => a.year.localeCompare(b.year)),
    hasLongitudinalTrend,
    insufficientTrendReason,
  };
}

/**
 * Groups clinical findings by verified anatomical systems and concepts using only the
 * loaded atlas's sex-specific mappings. Invalid, cross-sex, or unmapped findings are
 * excluded from mapped statistics and returned separately in unmappedFindings.
 */
export function computeAnatomicalDistribution(
  atlas: Atlas | null,
  findings: readonly ClinicalFinding[],
): AnatomicalDistributionSummary {
  if (!atlas) {
    return {
      bySystem: [],
      byRegion: [],
      mappedFindingsCount: 0,
      unmappedFindings: [...findings],
    };
  }

  const systemMap = new Map<SystemId, { bucket: AnatomicalSystemBucket; meshIds: Set<string> }>();
  const regionMap = new Map<string, { bucket: AnatomicalRegionBucket; meshIds: Set<string> }>();
  const unmappedFindings: ClinicalFinding[] = [];
  let mappedFindingsCount = 0;

  for (const finding of findings) {
    const target = resolveFindingTarget(atlas, finding);
    if (!target || !target.ids.length) {
      unmappedFindings.push(finding);
      continue;
    }

    mappedFindingsCount += 1;

    // Group by verified primary system
    let sysEntry = systemMap.get(target.primarySystem);
    if (!sysEntry) {
      sysEntry = {
        bucket: {
          system: target.primarySystem,
          findingCount: 0,
          meshCount: 0,
          findings: [],
          severities: { high: 0, moderate: 0, low: 0 },
        },
        meshIds: new Set<string>(),
      };
      systemMap.set(target.primarySystem, sysEntry);
    }
    sysEntry.bucket.findingCount += 1;
    sysEntry.bucket.findings.push(finding);
    sysEntry.bucket.severities[finding.severity] += 1;
    for (const id of target.ids) sysEntry.meshIds.add(id);
    sysEntry.bucket.meshCount = sysEntry.meshIds.size;

    // Group by verified concept / region
    const regionKey = target.concept.id;
    let regEntry = regionMap.get(regionKey);
    if (!regEntry) {
      regEntry = {
        bucket: {
          key: regionKey,
          concept: target.concept,
          system: target.primarySystem,
          meshCount: 0,
          findingCount: 0,
          findings: [],
          highestSeverity: finding.severity,
        },
        meshIds: new Set<string>(),
      };
      regionMap.set(regionKey, regEntry);
    }
    regEntry.bucket.findingCount += 1;
    regEntry.bucket.findings.push(finding);
    if (SEVERITY_RANK[finding.severity] > SEVERITY_RANK[regEntry.bucket.highestSeverity]) {
      regEntry.bucket.highestSeverity = finding.severity;
    }
    for (const id of target.ids) regEntry.meshIds.add(id);
    regEntry.bucket.meshCount = regEntry.meshIds.size;
  }

  const bySystem = Array.from(systemMap.values())
    .map((entry) => entry.bucket)
    .sort((a, b) => b.findingCount - a.findingCount || a.system.localeCompare(b.system));

  const byRegion = Array.from(regionMap.values())
    .map((entry) => entry.bucket)
    .sort(
      (a, b) =>
        SEVERITY_RANK[b.highestSeverity] - SEVERITY_RANK[a.highestSeverity] ||
        b.findingCount - a.findingCount ||
        a.concept.name.localeCompare(b.concept.name),
    );

  return {
    bySystem,
    byRegion,
    mappedFindingsCount,
    unmappedFindings,
  };
}
