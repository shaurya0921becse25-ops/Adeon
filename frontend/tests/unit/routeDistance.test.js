import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  calculateDailyRoute,
  clearRouteDistanceCache,
  formatDistance,
  haversineDistanceMeters,
} from '../../src/modules/itinerary/routeDistance.js'

describe('route distance calculations', () => {
  beforeEach(() => {
    clearRouteDistanceCache()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses OSRM driving geometry and per-leg road distances when available', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        code: 'Ok',
        routes: [{
          geometry: { coordinates: [[139.7, 35.6], [139.8, 35.7], [139.9, 35.8]] },
          legs: [{ distance: 5200 }, { distance: 7300 }],
        }],
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const route = await calculateDailyRoute({
      dayId: 'day-1',
      dayIndex: 0,
      title: 'Tokyo',
      stops: [
        { placeId: 'place-1', longitude: 139.7, latitude: 35.6 },
        { placeId: 'place-2', longitude: 139.8, latitude: 35.7 },
        { placeId: 'place-3', longitude: 139.9, latitude: 35.8 },
      ],
    })

    expect(fetchMock).toHaveBeenCalledOnce()
    expect(fetchMock.mock.calls[0][0]).toContain('/route/v1/driving/')
    expect(route.status).toBe('road')
    expect(route.distanceMeters).toBe(12500)
    expect(route.legs.map((leg) => leg.distanceMeters)).toEqual([5200, 7300])
    expect(route.segments[0].coordinates).toHaveLength(3)
  })

  it('labels straight-line fallback distances as approximate when routing is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))

    const route = await calculateDailyRoute({
      dayId: 'day-2',
      stops: [
        { placeId: 'place-1', longitude: 0, latitude: 0 },
        { placeId: 'place-2', longitude: 0, latitude: 1 },
      ],
    })

    expect(route.status).toBe('approximate')
    expect(route.approximateLegCount).toBe(1)
    expect(route.distanceMeters).toBeCloseTo(111195, -1)
    expect(route.segments[0].source).toBe('approximate')
    expect(route.segments[0].coordinates).toEqual([[0, 0], [0, 1]])
  })

  it('does not connect across stops without coordinates and reports a partial route', async () => {
    const route = await calculateDailyRoute({
      dayId: 'day-3',
      mode: 'walking',
      stops: [
        { placeId: 'place-1', longitude: 0, latitude: 0 },
        { placeId: 'place-missing', longitude: null, latitude: null },
        { placeId: 'place-2', longitude: 0, latitude: 1 },
      ],
    })

    expect(route.status).toBe('partial')
    expect(route.distanceMeters).toBeNull()
    expect(route.missingCoordinateCount).toBe(1)
    expect(route.segments).toHaveLength(0)
  })

  it('formats short and long distances and rejects invalid coordinates', () => {
    expect(formatDistance(840)).toBe('840 m')
    expect(formatDistance(12450)).toBe('12.5 km')
    expect(formatDistance(null)).toBe('Unavailable')
    expect(haversineDistanceMeters([0, 0], [0, 1])).toBeCloseTo(111195, -1)
    expect(haversineDistanceMeters([181, 0], [0, 1])).toBeNull()
  })
})
