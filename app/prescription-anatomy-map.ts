import type { Atlas, Concept, Sex, SystemId } from './anatomy';
import type { FindingTargetSpec } from './patient-brief-data';

export type PrescriptionFileType = 'pdf' | 'image' | 'sample';
export type PrescriptionMappingStatus = 'verified' | 'ambiguous' | 'unmapped';

export interface PrescriptionExtractedInfo {
  diagnosis: string;
  indication: string;
  findings: string;
  medications: string[];
  prescriptionDate: string; // ISO YYYY-MM-DD
  doctorName: string;
}

export interface ConditionAnatomyRule {
  id: string;
  label: string;
  status: 'verified' | 'ambiguous';
  keywords: readonly string[];
  description: string;
  caveat?: string;
  targets: Record<Sex, FindingTargetSpec>;
}

export interface PrescriptionMappingEvaluation {
  status: PrescriptionMappingStatus;
  suggestedRuleIds: string[];
  activeRuleIds: string[];
  matchedRules: ConditionAnatomyRule[];
  resolvedConceptIds: string[];
  resolvedPartIds: string[];
  primarySystem: SystemId | null;
  concept: Concept | null;
  reason: string;
  medicationIgnoredWarning: boolean;
}

export interface PrescriptionRecord {
  id: string;
  fileName: string;
  fileType: PrescriptionFileType;
  fileSizeBytes?: number;
  mimeType?: string;
  objectUrl?: string;
  samplePreviewLines?: string[];
  uploadedAt: string;
  extractionMode: 'demo-preset' | 'manual';
  extracted: PrescriptionExtractedInfo;
  selectedRuleIds: string[];
  confirmed: boolean;
  isDemo: true;
}

export const MAX_PRESCRIPTION_BYTES = 20 * 1024 * 1024; // 20 MB client-side safety limit

/**
 * Curated condition-to-anatomy rules strictly reusing verified concept & part IDs
 * from public/models/atlas.json (male) and public/models/atlas-female.json (female).
 * Medication names are NEVER used to infer anatomical mappings.
 */
export const CONDITION_ANATOMY_RULES: readonly ConditionAnatomyRule[] = [
  {
    id: 'rule-cardiac',
    label: 'Heart (Cardiac)',
    status: 'verified',
    keywords: [
      'cardiac',
      'heart',
      'coronary',
      'myocardial',
      'arrhythmia',
      'pericardial',
      'cardiomegaly',
      'palpitation',
      'cardiology',
    ],
    description: 'Verified mapping to the heart in both male and female reference atlases.',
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
  },
  {
    id: 'rule-pulmonary',
    label: 'Bilateral lungs (Respiratory)',
    status: 'verified',
    keywords: [
      'pulmonary',
      'lung',
      'lungs',
      'pneumonia',
      'bronchitis',
      'asthma',
      'copd',
      'respiratory',
      'pleural',
      'thoracic opacity',
      'pulmonology',
    ],
    description: 'Verified bilateral mapping to right and left lungs in both reference atlases.',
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
  },
  {
    id: 'rule-lumbar',
    label: 'Lumbar vertebra L1 (Skeletal)',
    status: 'verified',
    keywords: [
      'lumbar',
      'l1 vertebra',
      'l1',
      'vertebra',
      'spine',
      'spondylosis',
      'low back',
      'lumbar strain',
      'musculoskeletal',
    ],
    description: 'Verified mapping to L1 vertebra in both male and female reference atlases.',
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
  },
  {
    id: 'rule-cardiopulmonary',
    label: 'Cardiopulmonary region (Ambiguous)',
    status: 'ambiguous',
    keywords: ['cardiopulmonary', 'chest tightness', 'chest discomfort', 'shortness of breath'],
    description: 'Spans both heart and bilateral lungs when a symptom description does not localize to one organ.',
    caveat: 'Ambiguous clinical phrasing — confirm manually before highlighting or isolating multiple organs.',
    targets: {
      male: {
        conceptIds: ['FMA7088', 'FMA7309', 'FMA7310'],
        partIds: ['FJ2417', 'FJ2449', 'FJ2441'],
        primarySystem: 'cardiac',
      },
      female: {
        conceptIds: ['HRA:heart', 'HRA:lungs_R', 'HRA:left_lungs_L'],
        partIds: ['HRAF0615'],
        primarySystem: 'cardiac',
      },
    },
  },
];

export function validatePrescriptionFile(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true; fileType: 'pdf' | 'image'; mimeType: string } | { ok: false; error: string } {
  const lowerName = file.name.toLowerCase();
  const mime = (file.type || '').toLowerCase();

  if (file.size <= 0) {
    return { ok: false, error: 'Selected file is empty.' };
  }
  if (file.size > MAX_PRESCRIPTION_BYTES) {
    return { ok: false, error: 'File exceeds the 20 MB client-side preview limit.' };
  }

  const isPdf = mime === 'application/pdf' || lowerName.endsWith('.pdf');
  const isPng = mime === 'image/png' || lowerName.endsWith('.png');
  const isJpg = mime === 'image/jpeg' || lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg');

  if (isPdf) return { ok: true, fileType: 'pdf', mimeType: 'application/pdf' };
  if (isPng) return { ok: true, fileType: 'image', mimeType: 'image/png' };
  if (isJpg) return { ok: true, fileType: 'image', mimeType: 'image/jpeg' };

  return {
    ok: false,
    error: 'Unsupported file format. Please upload a PDF, JPG/JPEG, or PNG file.',
  };
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesKeyword(haystack: string, keyword: string): boolean {
  const pattern = new RegExp(`\\b${escapeRegExp(keyword.toLowerCase())}\\b`, 'i');
  return pattern.test(haystack);
}

/**
 * Suggests candidate mapping rules from explicitly documented diagnosis, clinical indication,
 * and clinical findings ONLY. Medication names are deliberately excluded.
 */
export function suggestConditionRuleIds(extracted: PrescriptionExtractedInfo): string[] {
  const text = [extracted.diagnosis, extracted.indication, extracted.findings]
    .join(' ')
    .trim()
    .toLowerCase();
  if (!text) return [];

  const matched: string[] = [];
  for (const rule of CONDITION_ANATOMY_RULES) {
    if (rule.keywords.some((kw) => matchesKeyword(text, kw))) {
      matched.push(rule.id);
    }
  }
  return matched;
}

/**
 * Evaluates and strictly validates prescription-to-anatomy mappings against the currently
 * loaded sex-specific atlas. Never invents anatomical IDs, never falls back to the opposite
 * atlas, and never infers anatomy from medication names.
 */
export function resolvePrescriptionAnatomy(
  atlas: Atlas | null,
  extracted: PrescriptionExtractedInfo,
  selectedRuleIds: readonly string[],
  customRules: readonly ConditionAnatomyRule[] = CONDITION_ANATOMY_RULES,
): PrescriptionMappingEvaluation {
  const suggestedRuleIds = suggestConditionRuleIds(extracted);
  const medicationOnly =
    extracted.medications.length > 0 &&
    !extracted.diagnosis.trim() &&
    !extracted.indication.trim() &&
    !extracted.findings.trim();

  const ruleMap = new Map(customRules.map((rule) => [rule.id, rule]));
  const activeRules = selectedRuleIds
    .map((id) => ruleMap.get(id))
    .filter((rule): rule is ConditionAnatomyRule => !!rule);

  if (!atlas) {
    return {
      status: 'unmapped',
      suggestedRuleIds,
      activeRuleIds: [...selectedRuleIds],
      matchedRules: activeRules,
      resolvedConceptIds: [],
      resolvedPartIds: [],
      primarySystem: null,
      concept: null,
      reason: 'Reference anatomy atlas is still loading.',
      medicationIgnoredWarning: medicationOnly,
    };
  }

  if (!activeRules.length) {
    const suggestedAmbiguous = suggestedRuleIds.some(
      (id) => ruleMap.get(id)?.status === 'ambiguous',
    );
    return {
      status: suggestedAmbiguous ? 'ambiguous' : 'unmapped',
      suggestedRuleIds,
      activeRuleIds: [],
      matchedRules: [],
      resolvedConceptIds: [],
      resolvedPartIds: [],
      primarySystem: null,
      concept: null,
      reason: medicationOnly
        ? 'No verified anatomy mapping — medication names alone are never used to infer organs.'
        : suggestedAmbiguous
          ? 'Ambiguous clinical phrasing detected. Review and manually confirm a mapping before applying.'
          : 'No verified anatomy mapping found for the documented diagnosis or indication.',
      medicationIgnoredWarning: extracted.medications.length > 0 && suggestedRuleIds.length === 0,
    };
  }

  const sex: Sex = atlas.sex ?? 'male';
  const validParts = new Set(atlas.parts.map((p) => p.id));
  const conceptMap = new Map(atlas.concepts.map((c) => [c.id, c]));
  const partIds = new Set<string>();
  const conceptIds = new Set<string>();
  let primarySystem: SystemId | null = null;
  let primaryConcept: Concept | null = null;
  let hasAmbiguous = false;

  for (const rule of activeRules) {
    const spec = rule.targets[sex];
    if (!spec) continue;
    let ruleMatchedAny = false;
    for (const cid of spec.conceptIds) {
      const c = conceptMap.get(cid);
      if (c) {
        for (const elId of c.elements) {
          if (validParts.has(elId)) {
            partIds.add(elId);
            ruleMatchedAny = true;
          }
        }
        if (ruleMatchedAny) {
          conceptIds.add(cid);
          if (!primaryConcept) primaryConcept = c;
        }
      }
    }
    if (spec.partIds) {
      for (const pid of spec.partIds) {
        if (validParts.has(pid)) {
          partIds.add(pid);
          ruleMatchedAny = true;
        }
      }
    }
    if (ruleMatchedAny) {
      if (!primarySystem) primarySystem = spec.primarySystem;
      if (rule.status === 'ambiguous') hasAmbiguous = true;
    }
  }

  const verifiedPartIds = Array.from(partIds);
  const verifiedConceptIds = Array.from(conceptIds);

  if (!verifiedPartIds.length) {
    return {
      status: 'unmapped',
      suggestedRuleIds,
      activeRuleIds: activeRules.map((r) => r.id),
      matchedRules: activeRules,
      resolvedConceptIds: [],
      resolvedPartIds: [],
      primarySystem: null,
      concept: null,
      reason: `No verified anatomy mapping — selected rule IDs do not match the loaded ${sex} atlas.`,
      medicationIgnoredWarning: false,
    };
  }

  const concept: Concept = {
    id:
      verifiedConceptIds.length === 1 && primaryConcept
        ? primaryConcept.id
        : `RX:${activeRules.map((r) => r.id).join('+')}`,
    name:
      verifiedConceptIds.length === 1 && primaryConcept
        ? primaryConcept.name
        : activeRules.map((r) => r.label).join(' + '),
    elements: verifiedPartIds,
  };

  return {
    status: hasAmbiguous ? 'ambiguous' : 'verified',
    suggestedRuleIds,
    activeRuleIds: activeRules.map((r) => r.id),
    matchedRules: activeRules,
    resolvedConceptIds: verifiedConceptIds,
    resolvedPartIds: verifiedPartIds,
    primarySystem,
    concept,
    reason: hasAmbiguous
      ? 'Includes an ambiguous region mapping — review carefully before isolating in 3D.'
      : `Verified against the ${sex} atlas (${verifiedPartIds.length} ${verifiedPartIds.length === 1 ? 'mesh' : 'meshes'}).`,
    medicationIgnoredWarning: false,
  };
}

/**
 * Returns ONLY confirmed prescriptions whose verified anatomical mapping in the loaded atlas
 * overlaps the currently selected anatomical structure/parts.
 */
export function getPrescriptionsForSelection(
  prescriptions: readonly PrescriptionRecord[],
  atlas: Atlas | null,
  selectedConcept: Concept | null,
  selectedPartId: string | null,
  selectedIds: readonly string[],
): { record: PrescriptionRecord; evaluation: PrescriptionMappingEvaluation }[] {
  if (!atlas || (!selectedConcept && !selectedPartId && !selectedIds.length)) return [];
  const selectedSet = new Set(selectedIds);
  if (selectedPartId) selectedSet.add(selectedPartId);

  const matches: { record: PrescriptionRecord; evaluation: PrescriptionMappingEvaluation }[] = [];
  for (const record of prescriptions) {
    if (!record.confirmed || !record.selectedRuleIds.length) continue;
    const evaluation = resolvePrescriptionAnatomy(atlas, record.extracted, record.selectedRuleIds);
    if (!evaluation.resolvedPartIds.length) continue;
    const conceptMatch =
      !!selectedConcept && evaluation.resolvedConceptIds.includes(selectedConcept.id);
    const partOverlap = evaluation.resolvedPartIds.some((id) => selectedSet.has(id));
    if (conceptMatch || partOverlap) {
      matches.push({ record, evaluation });
    }
  }
  return matches.sort((a, b) =>
    b.record.extracted.prescriptionDate.localeCompare(a.record.extracted.prescriptionDate),
  );
}

/**
 * Creates clearly fictional sample prescriptions for Stage 7A frontend-only preview:
 * cardiac, respiratory, musculoskeletal, and an unsupported/ambiguous example.
 */
export function createDemoSamplePrescriptions(): PrescriptionRecord[] {
  return [
    {
      id: 'rx-demo-cardiac',
      fileName: 'fictional_cardiac_prescription.pdf',
      fileType: 'sample',
      uploadedAt: '2026-09-09',
      extractionMode: 'demo-preset',
      extracted: {
        diagnosis: 'Cardiac rhythm evaluation (fictional demo)',
        indication: 'Cardiology clinic follow-up marker for heart review',
        findings: 'Documented demonstration cardiac note mapped to heart.',
        medications: ['Demo beta-blocker (placeholder)'],
        prescriptionDate: '2026-09-09',
        doctorName: 'Dr. A. Kapoor (Fictional)',
      },
      selectedRuleIds: ['rule-cardiac'],
      confirmed: true,
      samplePreviewLines: [
        'FICTIONAL SAMPLE PRESCRIPTION — DEMO ONLY',
        'Clinic: Cardiology Clinic (Demo)',
        'Date: 2026-09-09 | Clinician: Dr. A. Kapoor (Fictional)',
        'Diagnosis: Cardiac rhythm evaluation (fictional demo)',
        'Indication: Cardiology clinic follow-up marker for heart review',
        'Findings: Documented demonstration cardiac note mapped to heart.',
        'Rx: Demo beta-blocker (placeholder — not a real prescription)',
      ],
      isDemo: true,
    },
    {
      id: 'rx-demo-respiratory',
      fileName: 'fictional_respiratory_note.png',
      fileType: 'sample',
      uploadedAt: '2026-02-14',
      extractionMode: 'demo-preset',
      extracted: {
        diagnosis: 'Bilateral pulmonary follow-up (fictional demo)',
        indication: 'Respiratory imaging review covering right and left lungs',
        findings: 'Demonstration bilateral lung note.',
        medications: ['Demo bronchodilator (placeholder)'],
        prescriptionDate: '2026-02-14',
        doctorName: 'Dr. P. Rao (Fictional)',
      },
      selectedRuleIds: ['rule-pulmonary'],
      confirmed: true,
      samplePreviewLines: [
        'FICTIONAL SAMPLE PRESCRIPTION — DEMO ONLY',
        'Clinic: Diagnostic Pulmonology (Demo)',
        'Date: 2026-02-14 | Clinician: Dr. P. Rao (Fictional)',
        'Diagnosis: Bilateral pulmonary follow-up (fictional demo)',
        'Indication: Respiratory imaging review covering right and left lungs',
        'Findings: Demonstration bilateral lung note.',
        'Rx: Demo bronchodilator (placeholder — not a real prescription)',
      ],
      isDemo: true,
    },
    {
      id: 'rx-demo-lumbar',
      fileName: 'fictional_lumbar_prescription.jpg',
      fileType: 'sample',
      uploadedAt: '2025-08-04',
      extractionMode: 'demo-preset',
      extracted: {
        diagnosis: 'Lumbar vertebra L1 baseline note (fictional demo)',
        indication: 'Musculoskeletal spine posture review',
        findings: 'Low/stable demonstration marker linked to L1 vertebra.',
        medications: ['Demo topical analgesic (placeholder)'],
        prescriptionDate: '2025-08-04',
        doctorName: 'Dr. K. Verma (Fictional)',
      },
      selectedRuleIds: ['rule-lumbar'],
      confirmed: true,
      samplePreviewLines: [
        'FICTIONAL SAMPLE PRESCRIPTION — DEMO ONLY',
        'Clinic: Orthopedics (Demo)',
        'Date: 2025-08-04 | Clinician: Dr. K. Verma (Fictional)',
        'Diagnosis: Lumbar vertebra L1 baseline note (fictional demo)',
        'Indication: Musculoskeletal spine posture review',
        'Findings: Low/stable demonstration marker linked to L1 vertebra.',
        'Rx: Demo topical analgesic (placeholder — not a real prescription)',
      ],
      isDemo: true,
    },
    {
      id: 'rx-demo-unsupported',
      fileName: 'fictional_unclear_handwriting.pdf',
      fileType: 'sample',
      uploadedAt: '2026-10-02',
      extractionMode: 'demo-preset',
      extracted: {
        diagnosis: 'Unspecified seasonal fatigue (unclear handwriting note)',
        indication: 'General wellness review — no localized organ stated',
        findings: 'Handwritten line omitted; requires manual review.',
        medications: ['Demo multivitamin (placeholder)'],
        prescriptionDate: '2026-10-02',
        doctorName: 'Dr. R. Nair (Fictional)',
      },
      selectedRuleIds: [],
      confirmed: false,
      samplePreviewLines: [
        'FICTIONAL SAMPLE PRESCRIPTION — DEMO ONLY',
        'Clinic: Primary Care (Demo)',
        'Date: 2026-10-02 | Clinician: Dr. R. Nair (Fictional)',
        'Diagnosis: Unspecified seasonal fatigue (unclear handwriting note)',
        'Indication: General wellness review — no localized organ stated',
        'Findings: [Handwritten line unclear — do not auto-interpret]',
        'Rx: Demo multivitamin (placeholder — not a real prescription)',
      ],
      isDemo: true,
    },
  ];
}
