import { AlertTriangle, ArrowRight, BarChart3, Calendar, Crosshair, Focus, Info } from 'lucide-react';
import { edition, systemName, type Sex } from './anatomy';
import { displayName } from './discovery';
import {
  SEVERITY_LABELS,
  TIMELINE_CATEGORY_LABELS,
  TIMELINE_CATEGORY_ORDER,
  formatClinicalDate,
  type AnatomicalDistributionSummary,
  type ClinicalFinding,
  type ClinicalTrendsSummary,
  type PatientOverviewMetrics,
  type PatientProfile,
} from './patient-brief-data';

interface PatientOverviewProps {
  patient: PatientProfile;
  sex: Sex;
  atlasLoaded: boolean;
  metrics: PatientOverviewMetrics;
  trends: ClinicalTrendsSummary;
  distribution: AnatomicalDistributionSummary;
  findings: readonly ClinicalFinding[];
  filteredEventIds: ReadonlySet<string>;
  hasActiveTimelineFilters: boolean;
  onSelectFinding: (finding: ClinicalFinding) => void;
  onSelectEvent: (eventId: string) => void;
  onOpenWorkspace: () => void;
  onResetTimelineFilters: () => void;
}

export function PatientOverview({
  patient,
  sex,
  atlasLoaded,
  metrics,
  trends,
  distribution,
  findings,
  filteredEventIds,
  hasActiveTimelineFilters,
  onSelectFinding,
  onSelectEvent,
  onOpenWorkspace,
  onResetTimelineFilters,
}: PatientOverviewProps) {
  const totalF = metrics.totalFindings;
  const highPct = totalF ? (metrics.severityCounts.high / totalF) * 100 : 0;
  const modPct = totalF ? (metrics.severityCounts.moderate / totalF) * 100 : 0;
  const lowPct = totalF ? (metrics.severityCounts.low / totalF) * 100 : 0;
  const maxYearTotal = Math.max(1, ...trends.eventsByYear.map((b) => b.total));
  const maxSystemCount = Math.max(1, ...distribution.bySystem.map((s) => s.findingCount));

  return (
    <section className="pb-overview" aria-label="Patient overview and clinical insights">
      <div className="pb-overview-inner">
        <div className="pb-overview-head">
          <div>
            <h2>Patient Overview &amp; Clinical Insights</h2>
            <p className="pb-overview-sub">
              Dynamic summary for {patient.name} ({patient.id}) · {edition(sex).label} · Fictional demonstration data
            </p>
          </div>
          <div className="pb-overview-head-actions">
            {hasActiveTimelineFilters && (
              <button type="button" className="pb-btn-outline" onClick={onResetTimelineFilters}>
                Reset timeline filters
              </button>
            )}
            <button type="button" className="pb-btn-outline is-focus" onClick={onOpenWorkspace}>
              <Focus aria-hidden="true" />
              <span>Return to 3D Workspace</span>
            </button>
          </div>
        </div>

        {/* 1. Patient Overview KPI Cards */}
        <div className="pb-kpi-grid" role="list" aria-label="Key clinical metrics">
          <div className="pb-kpi-card" role="listitem">
            <span className="pb-kpi-label">Total clinical findings</span>
            <strong className="pb-kpi-value">{metrics.totalFindings}</strong>
            <span className="pb-kpi-note">
              {metrics.severityCounts.high} high · {metrics.severityCounts.moderate} moderate ·{' '}
              {metrics.severityCounts.low} low
            </span>
          </div>

          <div className="pb-kpi-card" role="listitem">
            <span className="pb-kpi-label">Timeline events</span>
            <strong className="pb-kpi-value">{metrics.totalEvents}</strong>
            <span className="pb-kpi-note">
              {hasActiveTimelineFilters
                ? `${metrics.filteredEventsCount} of ${metrics.totalEvents} shown in active filter`
                : 'All recorded encounters visible'}
            </span>
          </div>

          <div className="pb-kpi-card" role="listitem">
            <span className="pb-kpi-label">Mapped findings</span>
            <strong className="pb-kpi-value">
              {atlasLoaded ? `${distribution.mappedFindingsCount}/${metrics.totalFindings}` : '—'}
            </strong>
            <span className="pb-kpi-note">
              {atlasLoaded
                ? `${distribution.bySystem.length} systems · ${distribution.unmappedFindings.length} unmapped`
                : 'Waiting for atlas load'}
            </span>
          </div>

          <button
            type="button"
            className="pb-kpi-card is-interactive"
            role="listitem"
            disabled={!metrics.mostRecentEvent}
            onClick={() => metrics.mostRecentEvent && onSelectEvent(metrics.mostRecentEvent.id)}
          >
            <span className="pb-kpi-label">Most recent event</span>
            <strong className="pb-kpi-value is-date">
              {metrics.mostRecentEvent
                ? formatClinicalDate(metrics.mostRecentEvent.date)
                : 'None recorded'}
            </strong>
            <span className="pb-kpi-note pb-kpi-link-row">
              <span>{metrics.mostRecentEvent?.title ?? 'No timeline entries'}</span>
              {metrics.mostRecentEvent && <ArrowRight aria-hidden="true" />}
            </span>
          </button>
        </div>

        {/* Severity Distribution & Event Category Breakdown */}
        <div className="pb-ov-grid-2">
          <div className="pb-ov-card">
            <div className="pb-ov-card-head">
              <h3>Severity distribution</h3>
              <span className="pb-context-count">{metrics.totalFindings}</span>
            </div>

            {totalF > 0 ? (
              <>
                <svg
                  className="pb-stacked-bar"
                  viewBox="0 0 100 10"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label={`Severity distribution: ${metrics.severityCounts.high} high, ${metrics.severityCounts.moderate} moderate, ${metrics.severityCounts.low} low`}
                >
                  <rect className="pb-bar-bg" x="0" y="0" width="100" height="10" rx="3" />
                  {highPct > 0 && (
                    <rect className="pb-bar-high" x="0" y="0" width={highPct} height="10" />
                  )}
                  {modPct > 0 && (
                    <rect className="pb-bar-mod" x={highPct} y="0" width={modPct} height="10" />
                  )}
                  {lowPct > 0 && (
                    <rect
                      className="pb-bar-low"
                      x={highPct + modPct}
                      y="0"
                      width={lowPct}
                      height="10"
                    />
                  )}
                </svg>

                <div className="pb-sev-breakdown">
                  <div className="pb-sev-item">
                    <span className="pb-sev-dot is-high" aria-hidden="true" />
                    <span className="pb-sev-label">High</span>
                    <strong>{metrics.severityCounts.high}</strong>
                    <span className="pb-sev-pct">{Math.round(highPct)}%</span>
                  </div>
                  <div className="pb-sev-item">
                    <span className="pb-sev-dot is-moderate" aria-hidden="true" />
                    <span className="pb-sev-label">Moderate</span>
                    <strong>{metrics.severityCounts.moderate}</strong>
                    <span className="pb-sev-pct">{Math.round(modPct)}%</span>
                  </div>
                  <div className="pb-sev-item">
                    <span className="pb-sev-dot is-low" aria-hidden="true" />
                    <span className="pb-sev-label">Low / stable</span>
                    <strong>{metrics.severityCounts.low}</strong>
                    <span className="pb-sev-pct">{Math.round(lowPct)}%</span>
                  </div>
                </div>
              </>
            ) : (
              <p className="pb-context-empty">No findings recorded.</p>
            )}

            <div className="pb-unsupported-note" role="note">
              <Info aria-hidden="true" />
              <span>
                {metrics.hasExplicitStatusField
                  ? 'Status grouping available from recorded finding statuses.'
                  : 'Status grouping unavailable — explicit finding status is not stored in this demonstration dataset.'}
              </span>
            </div>
          </div>

          <div className="pb-ov-card">
            <div className="pb-ov-card-head">
              <h3>Timeline encounters by category</h3>
              <span className="pb-context-count">{metrics.totalEvents}</span>
            </div>

            <div className="pb-cat-bars">
              {TIMELINE_CATEGORY_ORDER.map((category) => {
                const count = metrics.eventsByCategory[category];
                const pct = metrics.totalEvents ? (count / metrics.totalEvents) * 100 : 0;
                return (
                  <div key={category} className="pb-dist-row">
                    <span className="pb-dist-label">
                      <span className={`pb-cat-dot is-${category}`} aria-hidden="true" />
                      <span>{TIMELINE_CATEGORY_LABELS[category]}</span>
                    </span>
                    <svg
                      className="pb-mini-bar"
                      viewBox="0 0 100 8"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <rect className="pb-bar-bg" x="0" y="0" width="100" height="8" rx="3" />
                      {pct > 0 && (
                        <rect
                          className={`pb-bar-cat is-${category}`}
                          x="0"
                          y="0"
                          width={pct}
                          height="8"
                          rx="3"
                        />
                      )}
                    </svg>
                    <strong className="pb-dist-count">{count}</strong>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 2. Clinical Trends */}
        <div className="pb-ov-card">
          <div className="pb-ov-card-head">
            <div className="pb-ov-title-row">
              <Calendar aria-hidden="true" />
              <h3>Chronological Clinical Trends</h3>
            </div>
            <span className="pb-context-count">{trends.points.length} finding events</span>
          </div>

          {!trends.hasLongitudinalTrend && (
            <div className="pb-trend-notice" role="note">
              <AlertTriangle aria-hidden="true" />
              <span>{trends.insufficientTrendReason}</span>
            </div>
          )}

          <div className="pb-trends-layout">
            <div className="pb-trend-list" role="list" aria-label="Chronological finding entries">
              {trends.points.length > 0 ? (
                trends.points.map((point) => {
                  const isFilteredOut = !filteredEventIds.has(point.event.id);
                  return (
                    <button
                      key={`${point.finding.id}-${point.event.id}`}
                      type="button"
                      role="listitem"
                      className={`pb-trend-item is-${point.finding.severity}`}
                      onClick={() => onSelectEvent(point.event.id)}
                    >
                      <span className="pb-trend-date">{formatClinicalDate(point.event.date)}</span>
                      <span className="pb-trend-body">
                        <span className="pb-trend-title-row">
                          <span className={`pb-sev-dot is-${point.finding.severity}`} aria-hidden="true" />
                          <strong>{point.finding.title}</strong>
                          <span className="pb-trend-sev">
                            {SEVERITY_LABELS[point.finding.severity]}
                          </span>
                        </span>
                        <span className="pb-trend-meta">
                          {point.event.title} · {point.regionLabel}
                          {isFilteredOut ? ' · Filtered' : ''}
                        </span>
                      </span>
                      <ArrowRight aria-hidden="true" />
                    </button>
                  );
                })
              ) : (
                <p className="pb-context-empty">No finding-linked timeline entries recorded.</p>
              )}
            </div>

            <div className="pb-year-chart-box">
              <div className="pb-year-chart-head">
                <BarChart3 aria-hidden="true" />
                <span>Recorded events by year</span>
              </div>
              <div className="pb-year-bars">
                {trends.eventsByYear.map((bucket) => {
                  const totalH = (bucket.total / maxYearTotal) * 68;
                  const findH = (bucket.findingEvents / maxYearTotal) * 68;
                  return (
                    <div key={bucket.year} className="pb-year-col">
                      <span className="pb-year-val">{bucket.total}</span>
                      <svg
                        className="pb-year-svg"
                        viewBox="0 0 28 72"
                        aria-label={`${bucket.year}: ${bucket.total} events, ${bucket.findingEvents} finding-linked`}
                      >
                        <rect
                          className="pb-year-bar-all"
                          x="4"
                          y={72 - totalH}
                          width="20"
                          height={totalH}
                          rx="3"
                        />
                        {findH > 0 && (
                          <rect
                            className="pb-year-bar-find"
                            x="4"
                            y={72 - findH}
                            width="20"
                            height={findH}
                            rx="3"
                          />
                        )}
                      </svg>
                      <span className="pb-year-label">{bucket.year}</span>
                    </div>
                  );
                })}
              </div>
              <div className="pb-year-legend">
                <span>
                  <i className="is-all" aria-hidden="true" /> All events
                </span>
                <span>
                  <i className="is-find" aria-hidden="true" /> Finding-linked
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Anatomical Distribution */}
        <div className="pb-ov-card">
          <div className="pb-ov-card-head">
            <div className="pb-ov-title-row">
              <Crosshair aria-hidden="true" />
              <h3>Anatomical Distribution</h3>
            </div>
            <span className="pb-context-count">
              {atlasLoaded ? `${distribution.mappedFindingsCount} mapped` : 'Loading'}
            </span>
          </div>

          {!atlasLoaded ? (
            <p className="pb-context-empty">
              Loading {edition(sex).label} reference atlas to verify anatomical mappings...
            </p>
          ) : (
            <div className="pb-anat-dist-grid">
              <div className="pb-anat-systems">
                <h4>By body system</h4>
                {distribution.bySystem.length > 0 ? (
                  distribution.bySystem.map((bucket) => {
                    const pct = (bucket.findingCount / maxSystemCount) * 100;
                    return (
                      <div key={bucket.system} className="pb-dist-row">
                        <span className="pb-dist-label">{systemName(bucket.system)}</span>
                        <svg
                          className="pb-mini-bar"
                          viewBox="0 0 100 8"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                        >
                          <rect className="pb-bar-bg" x="0" y="0" width="100" height="8" rx="3" />
                          <rect className="pb-bar-accent" x="0" y="0" width={pct} height="8" rx="3" />
                        </svg>
                        <strong className="pb-dist-count">
                          {bucket.findingCount} ({bucket.meshCount}m)
                        </strong>
                      </div>
                    );
                  })
                ) : (
                  <p className="pb-context-empty">No findings map to verified systems.</p>
                )}
              </div>

              <div className="pb-anat-regions">
                <h4>Mapped regions (click to isolate in 3D)</h4>
                <div className="pb-region-cards">
                  {distribution.byRegion.map((region) => (
                    <button
                      key={region.key}
                      type="button"
                      className={`pb-region-card is-${region.highestSeverity}`}
                      onClick={() => onSelectFinding(region.findings[0])}
                    >
                      <span className="pb-region-card-top">
                        <span className={`pb-sev-dot is-${region.highestSeverity}`} aria-hidden="true" />
                        <strong>{displayName(region.concept.name, 'en')}</strong>
                      </span>
                      <span className="pb-region-card-meta">
                        {systemName(region.system)} · {region.findingCount}{' '}
                        {region.findingCount === 1 ? 'finding' : 'findings'} · {region.meshCount}{' '}
                        {region.meshCount === 1 ? 'mesh' : 'meshes'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="pb-unmapped-box">
            {distribution.unmappedFindings.length > 0 ? (
              <>
                <strong>
                  Unmapped / invalid findings excluded from anatomy stats (
                  {distribution.unmappedFindings.length}):
                </strong>
                <ul>
                  {distribution.unmappedFindings.map((f) => (
                    <li key={f.id}>
                      {f.title} ({SEVERITY_LABELS[f.severity]})
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <span>
                Unmapped findings: 0 — all {metrics.totalFindings} findings map cleanly to verified{' '}
                {edition(sex).label} atlas structures.
              </span>
            )}
          </div>
        </div>

        {/* 4. Patient Clinical Summary (Recorded vs Calculated) */}
        <div className="pb-ov-card">
          <div className="pb-ov-card-head">
            <h3>Patient Clinical Summary</h3>
            <span className="pb-findings-demo-tag">Fictional demo · No diagnoses</span>
          </div>

          <div className="pb-summary-grid">
            <div className="pb-summary-col">
              <h4>Recorded information</h4>
              <dl className="pb-dl">
                <dt>Patient</dt>
                <dd>
                  {patient.name} ({patient.age} yrs, {patient.gender})
                </dd>
                <dt>Record ID</dt>
                <dd className="is-mono">{patient.id}</dd>
                <dt>Blood group</dt>
                <dd>{patient.bloodGroup}</dd>
                <dt>Allergies</dt>
                <dd>{patient.allergies.join(' · ')}</dd>
                <dt>Attending</dt>
                <dd>
                  {patient.attending} · {patient.department}
                </dd>
                <dt>Recorded findings</dt>
                <dd>{findings.map((f) => `${f.title} (${SEVERITY_LABELS[f.severity]})`).join('; ')}</dd>
                <dt>Key encounters</dt>
                <dd>
                  {metrics.earliestEvent
                    ? `${formatClinicalDate(metrics.earliestEvent.date)} (${metrics.earliestEvent.title}) → ${formatClinicalDate(metrics.mostRecentEvent!.date)} (${metrics.mostRecentEvent!.title})`
                    : 'No encounters recorded'}
                </dd>
              </dl>
            </div>

            <div className="pb-summary-col is-calculated">
              <h4>Calculated summary</h4>
              <dl className="pb-dl">
                <dt>Severity totals</dt>
                <dd>
                  {metrics.severityCounts.high} High, {metrics.severityCounts.moderate} Moderate,{' '}
                  {metrics.severityCounts.low} Low / stable
                </dd>
                <dt>Event span</dt>
                <dd>
                  {metrics.earliestEvent && metrics.mostRecentEvent
                    ? `${metrics.earliestEvent.date.slice(0, 4)}–${metrics.mostRecentEvent.date.slice(0, 4)} (${metrics.totalEvents} recorded events)`
                    : 'Insufficient data'}
                </dd>
                <dt>Associated systems</dt>
                <dd>
                  {atlasLoaded && distribution.bySystem.length > 0
                    ? distribution.bySystem.map((s) => systemName(s.system)).join(', ')
                    : atlasLoaded
                      ? 'None mapped'
                      : 'Atlas loading'}
                </dd>
                <dt>Associated regions</dt>
                <dd>
                  {atlasLoaded && distribution.byRegion.length > 0
                    ? distribution.byRegion.map((r) => displayName(r.concept.name, 'en')).join(', ')
                    : atlasLoaded
                      ? 'None mapped'
                      : 'Atlas loading'}
                </dd>
                <dt>Trend assessment</dt>
                <dd>
                  {trends.hasLongitudinalTrend
                    ? 'Multiple dated entries exist for at least one finding.'
                    : 'Insufficient longitudinal data (no progression inferred).'}
                </dd>
                <dt>Active filter</dt>
                <dd>
                  {hasActiveTimelineFilters
                    ? `${metrics.filteredEventsCount} of ${metrics.totalEvents} events match current filters`
                    : 'No timeline filters active'}
                </dd>
              </dl>
            </div>
          </div>

          <p className="pb-summary-disclaimer">
            This summary reflects fictional demonstration data only. It does not generate diagnoses,
            treatment recommendations, prescriptions, or unsupported medical conclusions.
          </p>
        </div>
      </div>
    </section>
  );
}
