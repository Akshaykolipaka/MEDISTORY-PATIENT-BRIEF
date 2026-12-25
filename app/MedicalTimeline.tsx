import { useEffect, useMemo, useRef, type KeyboardEvent } from 'react';
import {
  ArrowDownUp,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Focus,
  X,
} from 'lucide-react';
import {
  ATTENTION_LABELS,
  TIMELINE_CATEGORY_LABELS,
  TIMELINE_CATEGORY_ORDER,
  TIMELINE_PRESET_LABELS,
  formatClinicalDate,
  type ClinicalEvent,
  type TimelineCategory,
  type TimelinePresetId,
  type TimelineSortOrder,
} from './patient-brief-data';

const PRESET_ORDER: readonly Exclude<TimelinePresetId, 'custom'>[] = ['all', '6m', '1y', '2026'];

interface MedicalTimelineProps {
  allEvents: readonly ClinicalEvent[];
  filteredEvents: readonly ClinicalEvent[];
  activeEvent: ClinicalEvent | null;
  linkedEventIds: ReadonlySet<string>;
  hiddenSystemEventIds: ReadonlySet<string>;
  startDate: string;
  endDate: string;
  activePreset: TimelinePresetId;
  activeCategory: TimelineCategory | 'all';
  sortOrder: TimelineSortOrder;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  onSelectPreset: (preset: Exclude<TimelinePresetId, 'custom'>) => void;
  onSelectCategory: (category: TimelineCategory | 'all') => void;
  onToggleSortOrder: () => void;
  onResetFilters: () => void;
  hasSavedFilters?: boolean;
  onRestoreSavedFilters?: () => void;
  onSelectEvent: (eventId: string | null) => void;
  onFocusEventAnatomy: (event: ClinicalEvent) => void;
}

export function MedicalTimeline({
  allEvents,
  filteredEvents,
  activeEvent,
  linkedEventIds,
  hiddenSystemEventIds,
  startDate,
  endDate,
  activePreset,
  activeCategory,
  sortOrder,
  onStartDateChange,
  onEndDateChange,
  onSelectPreset,
  onSelectCategory,
  onToggleSortOrder,
  onResetFilters,
  hasSavedFilters,
  onRestoreSavedFilters,
  onSelectEvent,
  onFocusEventAnatomy,
}: MedicalTimelineProps) {
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const categoryCounts = useMemo(() => {
    const counts = new Map<TimelineCategory, number>();
    for (const event of allEvents) {
      counts.set(event.category, (counts.get(event.category) ?? 0) + 1);
    }
    return counts;
  }, [allEvents]);

  const activeIndex = useMemo(() => {
    if (!activeEvent) return -1;
    return filteredEvents.findIndex((e) => e.id === activeEvent.id);
  }, [activeEvent, filteredEvents]);

  const hasFiltersActive =
    activePreset !== 'all' || activeCategory !== 'all';

  useEffect(() => {
    if (!activeEvent) return;
    const node = itemRefs.current.get(activeEvent.id);
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeEvent]);

  function stepEvent(delta: -1 | 1) {
    if (!filteredEvents.length) return;
    if (activeIndex < 0) {
      onSelectEvent(filteredEvents[delta > 0 ? 0 : filteredEvents.length - 1].id);
      return;
    }
    const nextIdx = activeIndex + delta;
    if (nextIdx >= 0 && nextIdx < filteredEvents.length) {
      onSelectEvent(filteredEvents[nextIdx].id);
    }
  }

  function handleTrackKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepEvent(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepEvent(-1);
    } else if (e.key === 'Escape' && activeEvent) {
      e.preventDefault();
      onSelectEvent(null);
    }
  }

  const activeHasTarget = !!activeEvent && linkedEventIds.has(activeEvent.id);
  const activeTargetHidden = !!activeEvent && hiddenSystemEventIds.has(activeEvent.id);

  return (
    <section className="pb-timeline" aria-label="Medical history timeline">
      <div className="pb-timeline-head">
        <div className="pb-timeline-title-group">
          <h2>Medical History Timeline</h2>
          <span className="pb-timeline-count">
            {filteredEvents.length} of {allEvents.length} demo events
          </span>
        </div>

        <div className="pb-timeline-controls">
          <div className="pb-preset-group" role="group" aria-label="Quick date ranges">
            {PRESET_ORDER.map((preset) => (
              <button
                key={preset}
                type="button"
                className={activePreset === preset ? 'is-active' : undefined}
                aria-pressed={activePreset === preset}
                onClick={() => onSelectPreset(preset)}
              >
                {TIMELINE_PRESET_LABELS[preset]}
              </button>
            ))}
          </div>

          <div className="pb-date-controls">
            <label className="pb-date-field">
              <Calendar aria-hidden="true" />
              <span className="pb-date-label">From</span>
              <input
                type="date"
                value={startDate}
                max={endDate || undefined}
                aria-label="Timeline start date"
                onChange={(e) => onStartDateChange(e.target.value)}
              />
            </label>
            <label className="pb-date-field">
              <span className="pb-date-label">To</span>
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                aria-label="Timeline end date"
                onChange={(e) => onEndDateChange(e.target.value)}
              />
            </label>
          </div>

          <button
            type="button"
            className="pb-tl-action-btn"
            onClick={onToggleSortOrder}
            title={
              sortOrder === 'asc'
                ? 'Sorted oldest to newest — click to reverse'
                : 'Sorted newest to oldest — click to reverse'
            }
          >
            <ArrowDownUp aria-hidden="true" />
            <span>{sortOrder === 'asc' ? 'Oldest' : 'Newest'}</span>
          </button>

          {hasFiltersActive && (
            <button type="button" className="pb-btn-outline" onClick={onResetFilters}>
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="pb-timeline-filter-row" role="group" aria-label="Filter events by category">
        <button
          type="button"
          className={`pb-cat-btn ${activeCategory === 'all' ? 'is-active' : ''}`}
          aria-pressed={activeCategory === 'all'}
          onClick={() => onSelectCategory('all')}
        >
          All categories
          <span className="pb-cat-count">{allEvents.length}</span>
        </button>
        {TIMELINE_CATEGORY_ORDER.map((category) => {
          const count = categoryCounts.get(category) ?? 0;
          const isActive = activeCategory === category;
          return (
            <button
              key={category}
              type="button"
              className={`pb-cat-btn is-${category} ${isActive ? 'is-active' : ''}`}
              aria-pressed={isActive}
              onClick={() => onSelectCategory(isActive ? 'all' : category)}
            >
              <span className={`pb-cat-dot is-${category}`} aria-hidden="true" />
              <span>{TIMELINE_CATEGORY_LABELS[category]}</span>
              <span className="pb-cat-count">{count}</span>
            </button>
          );
        })}
      </div>

      {hasSavedFilters && onRestoreSavedFilters && (
        <div className="pb-tl-saved-notice" role="status">
          <span>Filters temporarily broadened to reveal a linked event.</span>
          <button type="button" className="pb-inline-link" onClick={onRestoreSavedFilters}>
            Restore previous filters
          </button>
        </div>
      )}

      <div
        className="pb-timeline-track"
        role="list"
        onKeyDown={handleTrackKeyDown}
        aria-label="Chronological patient events"
      >
        {filteredEvents.length === 0 ? (
          <div className="pb-timeline-empty">
            <span>
              No demonstration events match the current date range or category filter.
            </span>
            <button type="button" className="pb-btn-outline" onClick={onResetFilters}>
              Reset filters
            </button>
          </div>
        ) : (
          filteredEvents.map((event, idx) => {
            const selected = activeEvent?.id === event.id;
            const year = event.date.slice(0, 4);
            const prevYear = idx > 0 ? filteredEvents[idx - 1].date.slice(0, 4) : null;
            const showYear = idx === 0 || year !== prevYear;
            const hasAnatomy = linkedEventIds.has(event.id);
            const sysHidden = hiddenSystemEventIds.has(event.id);
            return (
              <div key={event.id} className="pb-tl-slot" role="listitem">
                <div className="pb-tl-axis-row" aria-hidden="true">
                  <span className="pb-tl-rail" />
                  <span
                    className={`pb-tl-node is-${event.category} ${
                      event.attention === 'alert'
                        ? 'is-alert'
                        : event.attention === 'review'
                          ? 'is-review'
                          : ''
                    } ${selected ? 'is-selected' : ''}`}
                  />
                  {showYear && <span className="pb-tl-year">{year}</span>}
                </div>
                <button
                  ref={(el) => {
                    if (el) itemRefs.current.set(event.id, el);
                    else itemRefs.current.delete(event.id);
                  }}
                  type="button"
                  aria-pressed={selected}
                  className={`pb-event-btn is-${event.category} ${
                    event.attention === 'alert'
                      ? 'is-alert'
                      : event.attention === 'review'
                        ? 'is-review'
                        : ''
                  }`}
                  onClick={() => onSelectEvent(selected ? null : event.id)}
                >
                  <span className="pb-event-meta">
                    <span>{formatClinicalDate(event.date)}</span>
                    {event.attention !== 'routine' && (
                      <span
                        className={`pb-event-attention ${
                          event.attention === 'alert' ? 'is-alert' : 'is-review'
                        }`}
                      >
                        {ATTENTION_LABELS[event.attention]}
                      </span>
                    )}
                  </span>
                  <span className="pb-event-title">{event.title}</span>
                  <span className="pb-event-foot">
                    <span className={`pb-event-cat-label is-${event.category}`}>
                      {TIMELINE_CATEGORY_LABELS[event.category]}
                    </span>
                    {hasAnatomy ? (
                      <span
                        className={`pb-event-link-ind ${sysHidden ? 'is-hidden' : ''}`}
                        title={
                          sysHidden
                            ? 'Linked to 3D anatomy (primary system currently hidden)'
                            : 'Linked to 3D anatomy'
                        }
                      >
                        <Crosshair aria-hidden="true" />
                      </span>
                    ) : (
                      <span className="pb-event-unmapped" title="No 3D anatomical mapping">
                        Text only
                      </span>
                    )}
                  </span>
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Compact navigation & quick-action bar only — authoritative event details live in Case Details */}
      {activeEvent && (
        <div
          className={`pb-event-nav-bar ${
            activeEvent.attention === 'alert'
              ? 'is-alert'
              : activeEvent.attention === 'review'
                ? 'is-review'
                : ''
          }`}
          role="region"
          aria-label="Selected event quick controls"
        >
          <div className="pb-event-nav-info">
            <span className={`pb-cat-dot is-${activeEvent.category}`} aria-hidden="true" />
            <strong>{activeEvent.title}</strong>
            <span className="pb-event-nav-date">{formatClinicalDate(activeEvent.date)}</span>
            <span className="pb-event-nav-pos">
              {activeIndex + 1} / {filteredEvents.length}
            </span>
          </div>

          <div className="pb-event-nav-actions">
            {activeHasTarget && (
              <button
                type="button"
                className="pb-btn-outline is-focus"
                onClick={() => onFocusEventAnatomy(activeEvent)}
                title={
                  activeTargetHidden
                    ? 'Isolate linked anatomy in 3D (system filter remains preserved on restore)'
                    : 'Isolate linked anatomy in 3D'
                }
              >
                <Focus aria-hidden="true" />
                <span>Isolate in 3D</span>
              </button>
            )}
            <button
              type="button"
              className="pb-tl-step-btn"
              onClick={() => stepEvent(-1)}
              disabled={activeIndex <= 0}
              aria-label="Previous event"
              title="Previous event (Left Arrow)"
            >
              <ChevronLeft aria-hidden="true" />
            </button>
            <button
              type="button"
              className="pb-tl-step-btn"
              onClick={() => stepEvent(1)}
              disabled={activeIndex < 0 || activeIndex >= filteredEvents.length - 1}
              aria-label="Next event"
              title="Next event (Right Arrow)"
            >
              <ChevronRight aria-hidden="true" />
            </button>
            <button
              type="button"
              className="pb-tl-step-btn"
              onClick={() => onSelectEvent(null)}
              aria-label="Clear selected timeline event"
              title="Close (Escape)"
            >
              <X aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
