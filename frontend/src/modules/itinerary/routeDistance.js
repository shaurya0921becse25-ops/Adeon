const OSRM_ROUTE_URL = 'https://router.project-osrm.org/route/v1/driving'
const ROUTE_CACHE_LIMIT = 80
const routeCache = new Map()

export function isValidRouteCoordinate(coordinate) {
  if (!Array.isArray(coordinate) || coordinate.length < 2) return false

  const [longitude, latitude] = coordinate
  return (
    Number.isFinite(longitude) &&
    Number.isFinite(latitude) &&
    longitude >= -180 &&
    longitude <= 180 &&
    latitude >= -90 &&
    latitude <= 90
  )
}

export function haversineDistanceMeters(start, end) {
  if (!isValidRouteCoordinate(start) || !isValidRouteCoordinate(end)) return null

  const radians = (degrees) => (degrees * Math.PI) / 180
  const [startLongitude, startLatitude] = start.map(radians)
  const [endLongitude, endLatitude] = end.map(radians)
  const latitudeDelta = endLatitude - startLatitude
  const longitudeDelta = endLongitude - startLongitude
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(startLatitude) *
      Math.cos(endLatitude) *
      Math.sin(longitudeDelta / 2) ** 2

  return 6_371_008.8 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
}

export function formatDistance(distanceMeters) {
  if (!Number.isFinite(distanceMeters) || distanceMeters < 0) return 'Unavailable'
  if (distanceMeters < 1000) return `${Math.round(distanceMeters)} m`

  const kilometers = distanceMeters / 1000
  const rounded = kilometers < 100
    ? Math.round(kilometers * 10) / 10
    : Math.round(kilometers)
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)} km`
}

function areSameCoordinate(first, second) {
  return first[0] === second[0] && first[1] === second[1]
}

function splitIntoCoordinateRuns(stops) {
  const runs = []
  let currentRun = []

  const finishRun = () => {
    if (currentRun.length > 0) runs.push(currentRun)
    currentRun = []
  }

  for (const stop of stops) {
    const coordinate = [stop.longitude, stop.latitude]
    if (!isValidRouteCoordinate(coordinate)) {
      finishRun()
      continue
    }

    const previousStop = currentRun[currentRun.length - 1]
    if (!previousStop || !areSameCoordinate(previousStop.coordinate, coordinate)) {
      currentRun.push({ ...stop, coordinate })
    }
  }

  finishRun()
  return runs
}

function routeCacheKey(coordinates) {
  return JSON.stringify(coordinates.map(([longitude, latitude]) => [
    Number(longitude.toFixed(6)),
    Number(latitude.toFixed(6)),
  ]))
}

async function fetchOsrmRoute(coordinates, signal) {
  const cacheKey = routeCacheKey(coordinates)
  const cached = routeCache.get(cacheKey)
  if (cached) return cached

  const coordinatePath = coordinates
    .map(([longitude, latitude]) => `${longitude},${latitude}`)
    .join(';')
  const url = `${OSRM_ROUTE_URL}/${coordinatePath}?overview=full&geometries=geojson&steps=false`
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal,
  })

  if (!response.ok) {
    throw new Error(`Routing service returned HTTP ${response.status}.`)
  }

  const result = await response.json()
  const route = result?.routes?.[0]
  const geometry = route?.geometry?.coordinates
  const legs = route?.legs

  if (
    result?.code !== 'Ok' ||
    !Array.isArray(geometry) ||
    geometry.length < 2 ||
    !geometry.every(isValidRouteCoordinate) ||
    !Array.isArray(legs) ||
    legs.length !== coordinates.length - 1 ||
    !legs.every((leg) => Number.isFinite(leg.distance) && leg.distance >= 0)
  ) {
    throw new Error('Routing service returned an invalid route.')
  }

  const routeData = {
    geometry,
    legDistances: legs.map((leg) => leg.distance),
  }

  if (routeCache.size >= ROUTE_CACHE_LIMIT) {
    routeCache.delete(routeCache.keys().next().value)
  }
  routeCache.set(cacheKey, routeData)
  return routeData
}

function approximateRun(run) {
  const legs = []
  const lineSegments = []

  for (let index = 0; index < run.length - 1; index += 1) {
    const from = run[index]
    const to = run[index + 1]
    const distanceMeters = haversineDistanceMeters(from.coordinate, to.coordinate)
    if (distanceMeters === null) continue

    legs.push({
      fromPlaceId: from.placeId,
      toPlaceId: to.placeId,
      distanceMeters,
      source: 'approximate',
    })
    lineSegments.push({
      source: 'approximate',
      coordinates: [from.coordinate, to.coordinate],
    })
  }

  return { legs, lineSegments }
}

export async function calculateDailyRoute({
  dayId,
  dayIndex,
  title,
  stops = [],
  mode = 'driving',
  signal,
}) {
  const validStopCount = stops.filter((stop) =>
    isValidRouteCoordinate([stop.longitude, stop.latitude])
  ).length
  const missingCoordinateCount = stops.length - validStopCount
  const runs = splitIntoCoordinateRuns(stops)
  const legs = []
  const segments = []

  for (const run of runs) {
    if (run.length < 2) continue

    let roadRoute = null
    if (mode === 'driving') {
      try {
        roadRoute = await fetchOsrmRoute(
          run.map((stop) => stop.coordinate),
          signal
        )
      } catch (error) {
        if (signal?.aborted || error?.name === 'AbortError') throw error
      }
    }

    if (roadRoute) {
      legs.push(
        ...roadRoute.legDistances.map((distanceMeters, index) => ({
          fromPlaceId: run[index].placeId,
          toPlaceId: run[index + 1].placeId,
          distanceMeters,
          source: 'road',
        }))
      )
      segments.push({ source: 'road', coordinates: roadRoute.geometry })
    } else {
      const approximate = approximateRun(run)
      legs.push(...approximate.legs)
      segments.push(...approximate.lineSegments)
    }
  }

  const distanceMeters = legs.length
    ? legs.reduce((total, leg) => total + leg.distanceMeters, 0)
    : null
  const approximateLegCount = legs.filter((leg) => leg.source === 'approximate').length
  const roadLegCount = legs.filter((leg) => leg.source === 'road').length

  let status = 'unavailable'
  if (legs.length > 0) {
    if (missingCoordinateCount > 0) status = 'partial'
    else if (approximateLegCount > 0) status = 'approximate'
    else status = 'road'
  } else if (missingCoordinateCount > 0) {
    status = 'partial'
  }

  return {
    dayId,
    dayIndex,
    title,
    mode,
    status,
    distanceMeters,
    missingCoordinateCount,
    approximateLegCount,
    roadLegCount,
    stopCount: stops.length,
    legs,
    segments,
  }
}

export async function calculateDailyRoutes(days, { mode = 'driving', signal } = {}) {
  const routes = new Array(days.length)
  let nextIndex = 0
  const concurrency = Math.min(3, days.length)

  const worker = async () => {
    while (nextIndex < days.length) {
      if (signal?.aborted) throw new DOMException('The operation was aborted.', 'AbortError')
      const index = nextIndex
      nextIndex += 1
      routes[index] = await calculateDailyRoute({ ...days[index], mode, signal })
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker))
  return routes
}

export function clearRouteDistanceCache() {
  routeCache.clear()
}
