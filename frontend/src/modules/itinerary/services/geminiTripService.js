import { apiRequest } from '../../../services/apiClient.js'
import { TripRepository } from '../../../itinerary/TripRepository.js'

const GEMINI_CACHE_PREFIX = 'abeon_gemini_trip_v1_'
const VALID_WEATHER_ICONS = new Set(['sun', 'cloud', 'cloud-sun', 'cloud-rain', 'cloud-drizzle'])

function mapWeatherIcon(rawIcon = '') {
  const s = String(rawIcon).toLowerCase()
  if (VALID_WEATHER_ICONS.has(s)) return s
  if (s.includes('rain') || s.includes('storm') || s.includes('thunder')) return 'cloud-rain'
  if (s.includes('drizzle') || s.includes('mist') || s.includes('fog')) return 'cloud-drizzle'
  if (s.includes('partly') || s.includes('few') || s.includes('scattered')) return 'cloud-sun'
  if (s.includes('cloud') || s.includes('overcast')) return 'cloud'
  return 'sun'
}

export function getCachedGeminiEnrichment(tripId) {
  if (!tripId || typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(`${GEMINI_CACHE_PREFIX}${tripId}`)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function saveCachedGeminiEnrichment(tripId, payload) {
  if (!tripId || typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(`${GEMINI_CACHE_PREFIX}${tripId}`, JSON.stringify(payload))
  } catch {
    // Ignore storage quota errors
  }
}

async function fetchLiveWeatherForPlaces(places = []) {
  const firstWithCoords = places.find((p) => Number.isFinite(Number(p?.lat)) && Number.isFinite(Number(p?.lng ?? p?.lon)))
  if (!firstWithCoords) return null
  const lat = Number(firstWithCoords.lat)
  const lon = Number(firstWithCoords.lng ?? firstWithCoords.lon)
  const res = await apiRequest(`/api/weather?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`, {
    method: 'GET',
    timeoutMs: 4500,
  })
  if (res.ok && res.data && res.data.temp) {
    return {
      temp: res.data.temp,
      icon: mapWeatherIcon(res.data.icon || res.data.description),
      source: res.data.source,
    }
  }
  return null
}

/**
 * Enriches a TripStore with real Gemini-generated days, weather, shopGuide,
 * expenses, and transports, caching the result in localStorage so Gemini is
 * only called once per trip. Never imports or overwrites any image URLs.
 */
export async function enrichTripWithGemini(store) {
  const trip = store?.trip
  if (!trip?.id) return null

  const existingDays = Array.isArray(store.days) ? store.days : []
  const daysCount = Math.max(1, existingDays.length || 4)

  // 1. Check localStorage cache first so we don't re-fetch from Gemini
  let enrichment = getCachedGeminiEnrichment(trip.id)
  if (trip.geminiEnriched && enrichment) {
    return null
  }

  // 2. Fetch live weather from /api/weather in parallel if needed
  const liveWeatherPromise = fetchLiveWeatherForPlaces(store.places || [])

  if (!enrichment) {
    const placeNames = (store.places || []).map((p) => p.name).filter(Boolean)
    const aiRes = await apiRequest('/api/ai/trip-plan', {
      method: 'POST',
      timeoutMs: 22000,
      body: {
        destination: trip.destination || trip.title || 'Shimla',
        daysCount,
        budget: trip.budget || 18000,
        currency: trip.currency || 'INR',
        startDate: trip.startDate || '',
        placeNames,
      },
    })

    if (!aiRes.ok || !aiRes.data) {
      // Even if Gemini fails/offline, still apply live weather if available
      const liveWeather = await liveWeatherPromise
      if (liveWeather && existingDays.length > 0) {
        const updatedDays = existingDays.map((d, idx) =>
          idx === 0 || !d.weatherTemp
            ? { ...d, weatherTemp: liveWeather.temp, weatherIcon: liveWeather.icon }
            : d
        )
        return TripRepository.updateTrip(trip.id, { days: updatedDays })
      }
      return null
    }

    enrichment = aiRes.data
    saveCachedGeminiEnrichment(trip.id, enrichment)
  }

  const liveWeather = await liveWeatherPromise

  // 3. Merge into TripStore (preserving exact day count and all existing images)
  const aiDays = Array.isArray(enrichment.days) ? enrichment.days : []
  const mergedDays = existingDays.map((day, idx) => {
    const aiDay = aiDays[idx] || {}
    const useLiveForToday = idx === 0 && liveWeather && liveWeather.source === 'live'
    return {
      ...day,
      title: aiDay.title || day.title,
      summary: aiDay.summary || day.summary,
      transportNote: aiDay.transportNote || day.transportNote || '',
      weatherTemp: useLiveForToday
        ? liveWeather.temp
        : aiDay.weatherTemp || liveWeather?.temp || day.weatherTemp || '20°C',
      weatherIcon: useLiveForToday
        ? liveWeather.icon
        : mapWeatherIcon(aiDay.weatherIcon || liveWeather?.icon || day.weatherIcon || 'sun'),
    }
  })

  const aiShopGuide = Array.isArray(enrichment.shopGuide)
    ? enrichment.shopGuide.map((item, idx) => ({
        id: `gem-shop-${trip.id}-${idx + 1}`,
        name: item.name || `Local Find ${idx + 1}`,
        category: item.category || 'Souvenirs',
        estimatedPrice: Number(item.estimatedPrice) || 500,
        area: item.area || trip.destination || 'City Center',
        story: item.story || '',
        tip: item.tip || '',
        tags: Array.isArray(item.tags) ? item.tags : ['local'],
        bought: false,
      }))
    : store.shopGuide || []

  const aiExpenses = Array.isArray(enrichment.expenses)
    ? enrichment.expenses.map((exp, idx) => ({
        id: `gem-exp-${trip.id}-${idx + 1}`,
        tripId: trip.id,
        title: exp.title || `Expense ${idx + 1}`,
        category: exp.category || 'other',
        amount: Math.max(0, Number(exp.amount) || 0),
        days: [Math.max(0, Math.min(daysCount - 1, Number(exp.dayIndex) || 0))],
        notes: exp.notes || '',
        createdAt: new Date().toISOString(),
      }))
    : store.expenses || []

  const aiTransports = Array.isArray(enrichment.transports)
    ? enrichment.transports.map((tr, idx) => ({
        id: `gem-tr-${trip.id}-${idx + 1}`,
        tripId: trip.id,
        type: tr.type || 'Train',
        title: tr.title || `${trip.destination} Transit`,
        provider: tr.provider || 'Local Transit',
        departureLocation: tr.departureLocation || 'Origin',
        arrivalLocation: tr.arrivalLocation || trip.destination || 'Destination',
        departureDate: trip.startDate || new Date().toISOString().split('T')[0],
        departureTime: tr.departureTime || '08:30',
        arrivalTime: tr.arrivalTime || '12:00',
        bookingRef: tr.bookingRef || `AB-${100 + idx}`,
        cost: Math.max(0, Number(tr.cost) || 0),
        notes: tr.notes || '',
      }))
    : store.transports || []

  const nextStore = {
    ...store,
    trip: {
      ...trip,
      geminiEnriched: true,
      updatedAt: new Date().toISOString(),
    },
    days: mergedDays,
    shopGuide: aiShopGuide.length > 0 ? aiShopGuide : store.shopGuide,
    expenses: aiExpenses.length > 0 ? aiExpenses : store.expenses,
    transports: aiTransports.length > 0 ? aiTransports : store.transports,
  }

  // Persist directly to localStorage via TripRepository.updateTrip + write
  TripRepository.updateTrip(trip.id, {
    days: nextStore.days,
    shopGuide: nextStore.shopGuide,
    expenses: nextStore.expenses,
    transports: nextStore.transports,
    geminiEnriched: true,
  })

  return nextStore
}
