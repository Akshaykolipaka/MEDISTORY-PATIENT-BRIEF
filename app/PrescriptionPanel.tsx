import { useMemo, useRef, useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Download,
  ExternalLink,
  FileText,
  Focus,
  Image as ImageIcon,
  Info,
  Trash2,
  Upload,
} from 'lucide-react';
import { edition, systemName, type Atlas, type Sex } from './anatomy';
import { displayName } from './discovery';
import { formatClinicalDate } from './patient-brief-data';
import { PdfPreview } from './PdfPreview';
import {
  CONDITION_ANATOMY_RULES,
  resolvePrescriptionAnatomy,
  validatePrescriptionFile,
  type PrescriptionExtractedInfo,
  type PrescriptionMappingEvaluation,
  type PrescriptionRecord,
} from './prescription-anatomy-map';

interface PrescriptionPanelProps {
  atlas: Atlas | null;
  sex: Sex;
  prescriptions: readonly PrescriptionRecord[];
  selectedPrescriptionId: string | null;
  onSelectPrescription: (id: string | null) => void;
  onUploadFile: (file: File, fileType: 'pdf' | 'image', mimeType: string) => void;
  onUpdateRecord: (id: string, patch: Partial<PrescriptionRecord>) => void;
  onDeleteRecord: (id: string) => void;
  onApplyTo3D: (record: PrescriptionRecord, isolate: boolean) => void;
  onOpenWorkspace: () => void;
}

type ReviewStatusKind = 'confirmed' | 'unreviewed' | 'unmapped';

function getReviewStatus(
  record: PrescriptionRecord,
  evaluation: PrescriptionMappingEvaluation,
): { kind: ReviewStatusKind; label: string; note?: string } {
  if (record.confirmed && evaluation.resolvedPartIds.length > 0) {
    return {
      kind: 'confirmed',
      label: 'Confirmed',
      note: evaluation.status === 'ambiguous' ? 'Ambiguous phrasing' : undefined,
    };
  }
  if (evaluation.status === 'unmapped' && evaluation.suggestedRuleIds.length === 0) {
    return {
      kind: 'unmapped',
      label: 'No Mapping',
    };
  }
  return {
    kind: 'unreviewed',
    label: 'Unreviewed',
    note: evaluation.status === 'ambiguous' ? 'Ambiguous phrasing' : undefined,
  };
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const EMPTY_EXAMPLE_PRESET: PrescriptionExtractedInfo = {
  diagnosis: 'Cardiac rhythm follow-up (fictional demo text)',
  indication: 'Cardiology clinic review — heart evaluation',
  findings: 'Example text entered for Stage 7A mapping preview only.',
  medications: ['Demo placeholder tablet'],
  prescriptionDate: '2026-11-18',
  doctorName: 'Dr. Example (Fictional)',
};

export function PrescriptionPanel({
  atlas,
  sex,
  prescriptions,
  selectedPrescriptionId,
  onSelectPrescription,
  onUploadFile,
  onUpdateRecord,
  onDeleteRecord,
  onApplyTo3D,
  onOpenWorkspace,
}: PrescriptionPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const reviewSectionRef = useRef<HTMLElement | null>(null);
  const [uploadError, setUploadError] = useState<string>('');
  const [dragging, setDragging] = useState(false);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

  const selectedRecord =
    prescriptions.find((r) => r.id === selectedPrescriptionId) ?? prescriptions[0] ?? null;

  const evaluations = useMemo(() => {
    const map = new Map<string, PrescriptionMappingEvaluation>();
    for (const record of prescriptions) {
      map.set(
        record.id,
        resolvePrescriptionAnatomy(atlas, record.extracted, record.selectedRuleIds),
      );
    }
    return map;
  }, [atlas, prescriptions]);

  const statusCounts = useMemo(() => {
    let confirmed = 0;
    let unreviewed = 0;
    let unmapped = 0;
    for (const record of prescriptions) {
      const ev = evaluations.get(record.id);
      if (!ev) continue;
      const st = getReviewStatus(record, ev).kind;
      if (st === 'confirmed') confirmed += 1;
      else if (st === 'unreviewed') unreviewed += 1;
      else unmapped += 1;
    }
    return { confirmed, unreviewed, unmapped };
  }, [prescriptions, evaluations]);

  const evaluation = selectedRecord ? evaluations.get(selectedRecord.id) ?? null : null;
  const selectedStatus =
    selectedRecord && evaluation ? getReviewStatus(selectedRecord, evaluation) : null;

  function processFile(file: File | undefined) {
    if (!file) return;
    const result = validatePrescriptionFile(file);
    if (!result.ok) {
      setUploadError(result.error);
      return;
    }
    setUploadError('');
    onUploadFile(file, result.fileType, result.mimeType);
    reviewSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    processFile(file);
  }

  function handleSelectFromList(id: string) {
    onSelectPrescription(id);
    reviewSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function updateField<K extends keyof PrescriptionExtractedInfo>(
    record: PrescriptionRecord,
    field: K,
    value: PrescriptionExtractedInfo[K],
  ) {
    onUpdateRecord(record.id, {
      extracted: { ...record.extracted, [field]: value },
      confirmed: false,
    });
  }

  function toggleRule(record: PrescriptionRecord, ruleId: string) {
    const has = record.selectedRuleIds.includes(ruleId);
    const nextIds = has
      ? record.selectedRuleIds.filter((id) => id !== ruleId)
      : [...record.selectedRuleIds, ruleId];
    onUpdateRecord(record.id, {
      selectedRuleIds: nextIds,
      confirmed: false,
    });
  }

  function applySuggestedRules(record: PrescriptionRecord) {
    if (!evaluation) return;
    // Auto-select only verified (non-ambiguous) suggested rules; leave ambiguous ones for manual review.
    const verifiedSuggested = evaluation.suggestedRuleIds.filter(
      (id) => CONDITION_ANATOMY_RULES.find((r) => r.id === id)?.status === 'verified',
    );
    onUpdateRecord(record.id, {
      selectedRuleIds: verifiedSuggested,
      confirmed: false,
    });
  }

  function loadFictionalExampleText(record: PrescriptionRecord) {
    onUpdateRecord(record.id, {
      extractionMode: 'demo-preset',
      extracted: { ...EMPTY_EXAMPLE_PRESET },
      selectedRuleIds: [],
      confirmed: false,
    });
  }

  function confirmAndApply(record: PrescriptionRecord, isolate: boolean) {
    const nextRecord: PrescriptionRecord = { ...record, confirmed: true };
    onUpdateRecord(record.id, { confirmed: true });
    onApplyTo3D(nextRecord, isolate);
  }

  return (
    <main className="pb-rx-view" aria-label="Prescription review workspace">
      <div className="pb-rx-inner">
        <div className="pb-rx-header">
          <div>
            <h2>Prescription Review</h2>
            <p className="pb-overview-sub">
              Dedicated review workspace · {edition(sex).label} · Manual verification required (no OCR/AI backend connected)
            </p>
          </div>
          <button type="button" className="pb-btn-outline is-focus" onClick={onOpenWorkspace}>
            <Focus aria-hidden="true" />
            <span>Back to 3D Workspace</span>
          </button>
        </div>

        <div className="pb-rx-prototype-note" role="note">
          <Info aria-hidden="true" />
          <span>
            <strong>Session-only prototype:</strong> No backend, authentication, OCR/AI extraction,
            or permanent medical-record storage is connected. Uploaded files remain in browser
            memory only and are cleared when this page refreshes.
          </span>
        </div>

        {/* Section 1: Full-width Upload Prescription area */}
        <section className="pb-rx-section pb-rx-upload-card" aria-label="Upload prescription">
          <div className="pb-rx-section-head">
            <h3>Upload Prescription</h3>
            <span className="pb-rx-section-meta">PDF, JPG/JPEG, or PNG · up to 20 MB · local preview only</span>
          </div>
          <div
            className={`pb-rx-dropzone ${dragging ? 'is-dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
          >
            <Upload aria-hidden="true" />
            <div className="pb-rx-dropzone-copy">
              <strong>Drop a prescription file here or browse from your device</strong>
              <span>Files stay strictly in this browser tab and are never uploaded to a server.</span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              aria-label="Upload prescription file"
              className="pb-rx-file-input"
              onChange={(e) => {
                processFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              className="pb-btn-outline is-focus"
              onClick={() => fileInputRef.current?.click()}
            >
              Choose file
            </button>
          </div>
          {uploadError && (
            <div className="pb-rx-error" role="alert">
              <AlertTriangle aria-hidden="true" />
              <span>{uploadError}</span>
            </div>
          )}
        </section>

        {/* Section 2: Clean responsive 2-column Document Preview + Manual Review */}
        <section
          ref={reviewSectionRef}
          className="pb-rx-review-section"
          aria-label="Selected prescription preview and manual review"
        >
          {!selectedRecord || !evaluation || !selectedStatus ? (
            <div className="pb-ov-card pb-rx-empty-card">
              <h3>No prescription selected</h3>
              <p className="pb-context-empty">
                Upload a PDF/JPG/PNG prescription above or choose a record from Session Prescriptions
                below to preview the document and review anatomical mappings.
              </p>
            </div>
          ) : (
            <div className="pb-rx-review-grid">
              {/* Left column: Uploaded document preview */}
              <div className="pb-ov-card pb-rx-preview-card">
                <div className="pb-ov-card-head pb-rx-preview-head">
                  <div className="pb-rx-preview-title-wrap">
                    <h3>Document Preview</h3>
                    <span className="pb-rx-file-badge">{selectedRecord.fileName}</span>
                  </div>
                  <div className="pb-rx-status-group">
                    <span className={`pb-rx-status is-${selectedStatus.kind}`}>
                      {selectedStatus.label}
                    </span>
                    {selectedStatus.note && (
                      <span className="pb-rx-mode-tag">{selectedStatus.note}</span>
                    )}
                  </div>
                </div>

                <div className="pb-rx-preview-meta">
                  <span>{selectedRecord.fileType === 'sample' ? 'Fictional sample' : 'Local upload'}</span>
                  {selectedRecord.fileSizeBytes ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{formatFileSize(selectedRecord.fileSizeBytes)}</span>
                    </>
                  ) : null}
                  {selectedRecord.uploadedAt ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Uploaded {formatClinicalDate(selectedRecord.uploadedAt)}</span>
                    </>
                  ) : null}
                </div>

                {selectedRecord.fileType === 'image' && selectedRecord.objectUrl ? (
                  failedImageUrl === selectedRecord.objectUrl ? (
                    <div className="pb-pdf-error" role="alert">
                      <AlertTriangle aria-hidden="true" />
                      <div className="pb-pdf-error-body">
                        <strong>Image preview unavailable</strong>
                        <span>
                          This image file appears unreadable or corrupted and could not be displayed.
                        </span>
                        <div className="pb-pdf-fallback-actions">
                          <a
                            href={selectedRecord.objectUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="pb-btn-outline is-focus"
                          >
                            <ExternalLink aria-hidden="true" />
                            <span>Open Image</span>
                          </a>
                          <a
                            href={selectedRecord.objectUrl}
                            download={selectedRecord.fileName}
                            className="pb-btn-outline"
                          >
                            <Download aria-hidden="true" />
                            <span>Download</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="pb-rx-preview-frame">
                      <img
                        src={selectedRecord.objectUrl}
                        alt={`Uploaded prescription preview: ${selectedRecord.fileName}`}
                        onError={() => setFailedImageUrl(selectedRecord.objectUrl ?? null)}
                      />
                    </div>
                  )
                ) : selectedRecord.fileType === 'pdf' && selectedRecord.objectUrl ? (
                  <PdfPreview
                    url={selectedRecord.objectUrl}
                    fileName={selectedRecord.fileName}
                  />
                ) : (
                  <div className="pb-rx-sample-sheet">
                    {(selectedRecord.samplePreviewLines ?? []).map((line, i) => (
                      <p key={i} className={i === 0 ? 'is-header' : undefined}>
                        {line}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              {/* Right column: Manual Review form + Separate Anatomy Mapping Layer */}
              <div className="pb-rx-review-col">
                <div className="pb-ov-card">
                  <div className="pb-ov-card-head pb-rx-card-head-wrap">
                    <div>
                      <h3>Extracted Information (Manual Review)</h3>
                      <p className="pb-rx-card-sub">
                        {selectedRecord.extractionMode === 'demo-preset'
                          ? 'Populated with fictional demo text — verify every field before confirming.'
                          : 'No OCR/AI connected — enter or transcribe explicitly written details manually.'}
                      </p>
                    </div>
                    {selectedRecord.fileType !== 'sample' && (
                      <button
                        type="button"
                        className="pb-btn-outline"
                        onClick={() => loadFictionalExampleText(selectedRecord)}
                      >
                        Load demo text
                      </button>
                    )}
                  </div>

                  <div className="pb-rx-form">
                    <label className="pb-rx-field">
                      <span>Disease or diagnosis (explicitly written)</span>
                      <input
                        type="text"
                        value={selectedRecord.extracted.diagnosis}
                        placeholder="e.g., Cardiac rhythm evaluation"
                        onChange={(e) => updateField(selectedRecord, 'diagnosis', e.target.value)}
                      />
                    </label>

                    <label className="pb-rx-field">
                      <span>Clinical indication</span>
                      <input
                        type="text"
                        value={selectedRecord.extracted.indication}
                        placeholder="e.g., Follow-up imaging review"
                        onChange={(e) => updateField(selectedRecord, 'indication', e.target.value)}
                      />
                    </label>

                    <label className="pb-rx-field">
                      <span>Clinical findings</span>
                      <textarea
                        rows={3}
                        value={selectedRecord.extracted.findings}
                        placeholder="Transcribe clear findings only — do not guess unclear handwriting"
                        onChange={(e) => updateField(selectedRecord, 'findings', e.target.value)}
                      />
                    </label>

                    <label className="pb-rx-field">
                      <span>
                        Medication names (comma-separated · display only, ignored for anatomy mapping)
                      </span>
                      <input
                        type="text"
                        value={selectedRecord.extracted.medications.join(', ')}
                        placeholder="e.g., Demo placeholder tablet"
                        onChange={(e) =>
                          updateField(
                            selectedRecord,
                            'medications',
                            e.target.value
                              .split(',')
                              .map((m) => m.trim())
                              .filter(Boolean),
                          )
                        }
                      />
                    </label>

                    <div className="pb-rx-field-row">
                      <label className="pb-rx-field">
                        <span>Prescription date</span>
                        <input
                          type="date"
                          value={selectedRecord.extracted.prescriptionDate}
                          onChange={(e) =>
                            updateField(selectedRecord, 'prescriptionDate', e.target.value)
                          }
                        />
                      </label>
                      <label className="pb-rx-field">
                        <span>Doctor name (optional)</span>
                        <input
                          type="text"
                          value={selectedRecord.extracted.doctorName}
                          placeholder="When explicitly written"
                          onChange={(e) => updateField(selectedRecord, 'doctorName', e.target.value)}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* Separate Anatomy Mapping Review Layer */}
                <div className="pb-ov-card">
                  <div className="pb-ov-card-head pb-rx-card-head-wrap">
                    <div>
                      <h3>Anatomy Mapping Review Layer</h3>
                      <p className="pb-rx-card-sub">
                        Validated separately against the {edition(sex).label} reference atlas.
                        Medications are never used to infer organs.
                      </p>
                    </div>
                    {evaluation.suggestedRuleIds.length > 0 && (
                      <button
                        type="button"
                        className="pb-inline-link"
                        onClick={() => applySuggestedRules(selectedRecord)}
                      >
                        Apply verified suggestions
                      </button>
                    )}
                  </div>

                  {evaluation.medicationIgnoredWarning && (
                    <div className="pb-rx-note-warn" role="note">
                      <AlertTriangle aria-hidden="true" />
                      <span>
                        Medication names were detected, but no documented diagnosis/indication matched
                        a verified anatomical rule. Anatomy is never inferred from medications alone.
                      </span>
                    </div>
                  )}

                  <div className="pb-rx-rules">
                    {CONDITION_ANATOMY_RULES.map((rule) => {
                      const checked = selectedRecord.selectedRuleIds.includes(rule.id);
                      const suggested = evaluation.suggestedRuleIds.includes(rule.id);
                      return (
                        <label
                          key={rule.id}
                          className={`pb-rx-rule-row ${checked ? 'is-checked' : ''} ${rule.status === 'ambiguous' ? 'is-ambiguous' : ''}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRule(selectedRecord, rule.id)}
                          />
                          <div className="pb-rx-rule-body">
                            <span className="pb-rx-rule-title">
                              <strong>{rule.label}</strong>
                              {suggested && <span className="pb-rx-rule-tag">Text match</span>}
                              {rule.status === 'ambiguous' && (
                                <span className="pb-rx-rule-tag is-warn">Ambiguous</span>
                              )}
                            </span>
                            <span className="pb-rx-rule-desc">{rule.description}</span>
                            {rule.caveat && <span className="pb-rx-rule-caveat">{rule.caveat}</span>}
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  <div className={`pb-rx-eval-box is-${evaluation.status}`} role="status">
                    {evaluation.status === 'verified' ? (
                      <CheckCircle2 aria-hidden="true" />
                    ) : evaluation.status === 'ambiguous' ? (
                      <AlertTriangle aria-hidden="true" />
                    ) : (
                      <Info aria-hidden="true" />
                    )}
                    <div className="pb-rx-eval-body">
                      <strong>
                        {evaluation.status === 'verified'
                          ? `Verified anatomy mapping: ${evaluation.concept ? displayName(evaluation.concept.name, 'en') : ''}`
                          : evaluation.status === 'ambiguous'
                            ? 'Ambiguous mapping — manual review required'
                            : 'No verified anatomy mapping'}
                      </strong>
                      <span>{evaluation.reason}</span>
                      {evaluation.resolvedConceptIds.length > 0 && (
                        <span className="pb-rx-eval-ids">
                          Concept IDs: {evaluation.resolvedConceptIds.join(', ')}
                          {evaluation.primarySystem
                            ? ` · Primary system: ${systemName(evaluation.primarySystem)}`
                            : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pb-rx-actions">
                    <button
                      type="button"
                      className="pb-btn-outline is-focus"
                      disabled={!evaluation.resolvedPartIds.length}
                      onClick={() => confirmAndApply(selectedRecord, false)}
                    >
                      <Crosshair aria-hidden="true" />
                      <span>Confirm &amp; Highlight in 3D</span>
                    </button>
                    <button
                      type="button"
                      className="pb-restore-btn"
                      disabled={!evaluation.resolvedPartIds.length}
                      onClick={() => confirmAndApply(selectedRecord, true)}
                    >
                      <Focus aria-hidden="true" />
                      <span>Confirm &amp; Isolate in 3D</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Section 3: Full-width Session Prescriptions list below */}
        <section className="pb-ov-card pb-rx-list-card" aria-label="Session prescriptions">
          <div className="pb-ov-card-head pb-rx-card-head-wrap">
            <div className="pb-rx-list-heading">
              <h3>Session Prescriptions</h3>
              <span className="pb-context-count">{prescriptions.length}</span>
            </div>
            <div className="pb-rx-summary-badges" aria-label="Prescription status counts">
              <span className="pb-rx-status is-confirmed">
                Confirmed: {statusCounts.confirmed}
              </span>
              <span className="pb-rx-status is-unreviewed">
                Unreviewed: {statusCounts.unreviewed}
              </span>
              <span className="pb-rx-status is-unmapped">
                No Mapping: {statusCounts.unmapped}
              </span>
            </div>
          </div>

          {prescriptions.length === 0 ? (
            <p className="pb-context-empty">
              No prescriptions in this session. Upload a PDF, JPG/JPEG, or PNG file above to begin.
            </p>
          ) : (
            <div className="pb-rx-list-grid" role="list">
              {prescriptions.map((record) => {
                const recEval = evaluations.get(record.id);
                const status = recEval
                  ? getReviewStatus(record, recEval)
                  : { kind: 'unmapped' as const, label: 'No Mapping' };
                const active = selectedRecord?.id === record.id;
                return (
                  <div
                    key={record.id}
                    role="listitem"
                    className={`pb-rx-list-item ${active ? 'is-active' : ''}`}
                  >
                    <button
                      type="button"
                      className="pb-rx-list-btn"
                      aria-pressed={active}
                      onClick={() => handleSelectFromList(record.id)}
                    >
                      <span className="pb-rx-list-top">
                        {record.fileType === 'image' ? (
                          <ImageIcon aria-hidden="true" />
                        ) : (
                          <FileText aria-hidden="true" />
                        )}
                        <strong className="pb-rx-list-name">
                          {record.extracted.diagnosis || record.fileName}
                        </strong>
                      </span>
                      <span className="pb-rx-list-meta">
                        <span>{record.fileName}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {record.extracted.prescriptionDate
                            ? formatClinicalDate(record.extracted.prescriptionDate)
                            : 'No date'}
                        </span>
                      </span>
                      <span className="pb-rx-list-badges">
                        <span className={`pb-rx-status is-${status.kind}`}>
                          {status.label}
                        </span>
                        {status.note && (
                          <span className="pb-rx-mode-tag">{status.note}</span>
                        )}
                        <span className="pb-rx-mode-tag">
                          {record.fileType === 'sample' ? 'Fictional sample' : 'Local upload'}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="pb-rx-del-btn"
                      title={`Remove ${record.fileName}`}
                      aria-label={`Remove ${record.fileName}`}
                      onClick={() => onDeleteRecord(record.id)}
                    >
                      <Trash2 aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
