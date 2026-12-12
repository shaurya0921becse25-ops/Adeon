import React, { useEffect } from 'react'
import PlanIcon from './PlanIcon.jsx'
import { formatDistance } from '../../routeDistance.js'

function getOverviewDistance(routes) {
  const availableRoutes = routes.filter((route) => route.distanceMeters !== null)
  if (availableRoutes.length === 0) return null

  return availableRoutes.reduce((total, route) => total + route.distanceMeters, 0)
}

function getRouteDistanceLabel(route) {
  if (route.distanceMeters === null) {
    return route.status === 'partial' ? 'Missing coordinates' : 'Unavailable'
  }

  const prefix = route.approximateLegCount > 0 ? '≈ ' : ''
  const partial = route.status === 'partial' ? 'Partial · ' : ''
  return `${partial}${prefix}${formatDistance(route.distanceMeters)}`
}

function getRouteModeIcon(mode) {
  if (mode === 'walking') return 'footprints'
  return 'car'
}

export default function TripDistanceOverview({
  isOpen,
  onToggle,
  days,
  routes,
  isLoading,
  routeMode,
  focusedDayId,
  calculationError,
  onSelectDay,
  onSelectAll,
  onHoverDay,
  onClose,
}) {
  const totalDistance = getOverviewDistance(routes)
  const hasApproximateRoutes = routes.some((route) => route.approximateLegCount > 0)
  const hasPartialRoutes = routes.some((route) => route.status === 'partial')
  const totalDistanceLabel = isLoading
    ? 'Calculating…'
    : totalDistance === null
      ? 'Unavailable'
      : `${hasPartialRoutes ? 'Known legs · ' : ''}${hasApproximateRoutes ? '≈ ' : ''}${formatDistance(totalDistance)}`

  useEffect(() => {
    if (!isOpen) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  return (
    <div className="trip-distance-control">
      <button
        type="button"
        className={`trip-distance-toggle ${isOpen ? 'is-open' : ''}`}
        aria-label={`Trip distance overview${isOpen ? ', close panel' : ''}`}
        aria-expanded={isOpen}
        aria-controls="trip-distance-panel"
        aria-pressed={isOpen}
        data-testid="trip-overview-pill"
        title="Trip distance overview"
        onClick={onToggle}
      >
        <PlanIcon name="route" size={18} />
      </button>

      {isOpen && (
        <section
          id="trip-distance-panel"
          className="trip-distance-panel"
          data-testid="trip-overview-panel"
          aria-label="Trip distance overview"
        >
          <header className="trip-distance-header">
            <span className="trip-distance-eyebrow">Total distance</span>
            <strong className="trip-distance-total">{totalDistanceLabel}</strong>
          </header>

          <div className="trip-distance-list">
            {days.length === 0 ? (
              <p className="trip-distance-empty">No itinerary days to summarize.</p>
            ) : days.map((day, index) => {
              const route = routes.find((entry) => entry.dayId === day.id)
              const routeColor = route?.color || '#64748b'
              const selected = focusedDayId === day.id

              return (
                <button
                  key={day.id}
                  type="button"
                  className={`trip-distance-day ${selected ? 'is-selected' : ''}`}
                  aria-pressed={selected}
                  onClick={() => selected ? onSelectAll() : onSelectDay(index)}
                  onMouseEnter={() => onHoverDay(day.id)}
                  onMouseLeave={() => onHoverDay(null)}
                >
                  <span
                    className="trip-distance-day-marker"
                    style={{ '--route-color': routeColor }}
                    aria-hidden="true"
                  />
                  <span className="trip-distance-day-title" title={day.title || day.date}>
                    {day.title || day.date || `Day ${index + 1}`}
                  </span>
                  <span className="trip-distance-mode" title={`${routeMode} route`}>
                    <PlanIcon name={getRouteModeIcon(routeMode)} size={12} />
                  </span>
                  <span className="trip-distance-day-value">
                    {isLoading ? '…' : getRouteDistanceLabel(route || { status: 'unavailable', distanceMeters: null })}
                  </span>
                </button>
              )
            })}
          </div>

          {calculationError && <p className="trip-distance-error">{calculationError}</p>}
        </section>
      )}
    </div>
  )
}
