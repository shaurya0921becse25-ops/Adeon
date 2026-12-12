/** @vitest-environment jsdom */
import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import TripDistanceOverview from '../../src/modules/itinerary/components/TripWorkspace/TripDistanceOverview.jsx'

afterEach(cleanup)

describe('TripDistanceOverview', () => {
  const days = [
    { id: 'day-1', title: 'Historic district and temples' },
    { id: 'day-2', title: 'Waterfront walk' },
  ]
  const routes = [
    {
      dayId: 'day-1',
      status: 'road',
      distanceMeters: 12450,
      stopCount: 3,
      missingCoordinateCount: 0,
      approximateLegCount: 0,
      color: '#0f766e',
    },
    {
      dayId: 'day-2',
      status: 'approximate',
      distanceMeters: 2410,
      stopCount: 2,
      missingCoordinateCount: 0,
      approximateLegCount: 1,
      color: '#2563eb',
    },
  ]

  it('shows calculated daily and trip distances and labels approximate routes', () => {
    render(
      <TripDistanceOverview
        isOpen
        onToggle={vi.fn()}
        onClose={vi.fn()}
        days={days}
        routes={routes}
        isLoading={false}
        routeMode="driving"
        focusedDayId={null}
        calculationError=""
        onSelectDay={vi.fn()}
        onSelectAll={vi.fn()}
        onHoverDay={vi.fn()}
      />
    )

    expect(screen.getByTestId('trip-overview-panel')).toBeTruthy()
    expect(screen.getByText('Total distance')).toBeTruthy()
    expect(screen.getByText('≈ 14.9 km')).toBeTruthy()
    expect(screen.getByText('12.5 km')).toBeTruthy()
    expect(screen.getByText('≈ 2.4 km')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'All routes' })).toBeNull()
  })

  it('selects and hovers a day route, and supports returning to all routes', () => {
    const onSelectDay = vi.fn()
    const onSelectAll = vi.fn()
    const onHoverDay = vi.fn()
    const props = {
      isOpen: true,
      onToggle: vi.fn(),
      onClose: vi.fn(),
      days,
      routes,
      isLoading: false,
      routeMode: 'driving',
      focusedDayId: null,
      calculationError: '',
      onSelectDay,
      onSelectAll,
      onHoverDay,
    }
    const { rerender } = render(<TripDistanceOverview {...props} />)

    const dayButton = screen.getByRole('button', { name: /Historic district and temples/ })
    fireEvent.mouseEnter(dayButton)
    fireEvent.click(dayButton)

    expect(onHoverDay).toHaveBeenNthCalledWith(1, 'day-1')
    expect(onSelectDay).toHaveBeenCalledWith(0)

    rerender(<TripDistanceOverview {...props} focusedDayId="day-1" />)
    fireEvent.click(screen.getByRole('button', { name: /Historic district and temples/ }))
    expect(onSelectAll).toHaveBeenCalledOnce()
  })
})
