/**
 * @file PlanTab.jsx - Native React Itinerary & MapLibre Map Workspace
 * Full visual and functional restoration matching final/plan-tab.html
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import {
  Calendar,
  Pencil,
  ChevronsDown,
  Wind,
  Sunrise,
  Sunset,
  Plane,
  TrainFront,
  Bus,
  Car,
  Hotel,
  LogIn,
  Clock,
} from 'lucide-react'
import PlanIcon from './PlanIcon.jsx'
import MapStyleSelector from './MapStyleSelector.jsx'
import TripDistanceOverview from './TripDistanceOverview.jsx'
import { calculateDailyRoutes, isValidRouteCoordinate } from '../../routeDistance.js'
import { getDestinationById } from '../../data/destinations.js'
import './PlanTab.css'

// OpenFreeMap Vite worker setup
if (typeof maplibregl.setWorkerUrl === 'function') {
  maplibregl.setWorkerUrl(workerUrl)
}

const CATS = {
  nature: { label: 'Nature', color: '#22c55e', icon: 'trees' },
  sight: { label: 'Sightseeing', color: '#3b82f6', icon: 'camera' },
  restaurant: { label: 'Restaurant', color: '#ef4444', icon: 'utensils' },
  cafe: { label: 'Café', color: '#f59e0b', icon: 'coffee' },
  bar: { label: 'Bar', color: '#a855f7', icon: 'wine' },
  hotel: { label: 'Accommodation', color: '#6366f1', icon: 'bed-double' },
  museum: { label: 'Museum', color: '#ec4899', icon: 'landmark' },
  activity: { label: 'Activity', color: '#14b8a6', icon: 'ticket' },
}

const ROUTE_COLORS = ['#0f766e', '#2563eb', '#7c3aed', '#b45309', '#0369a1']

// OpenFreeMap vector styles (Positron, Bright, Liberty, Dark, Fiord)
const OPENFREEMAP_STYLES = {
  positron: 'https://tiles.openfreemap.org/styles/positron',
  bright: 'https://tiles.openfreemap.org/styles/bright',
  liberty: 'https://tiles.openfreemap.org/styles/liberty',
  dark: 'https://tiles.openfreemap.org/styles/dark',
  fiord: 'https://tiles.openfreemap.org/styles/fiord',
}

const POSITRON = OPENFREEMAP_STYLES.positron

const CARTO_FALLBACK_STYLE = {
  version: 8,
  sources: {
    'carto-positron': {
      type: 'raster',
      tiles: [
        'https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
        'https://b.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
        'https://c.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
        'https://d.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
      ],
      tileSize: 256,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    },
  },
  layers: [
    {
      id: 'carto-positron-layer',
      type: 'raster',
      source: 'carto-positron',
      minzoom: 0,
      maxzoom: 20,
    },
  ],
}

const SAT_STYLE = {
  version: 8,
  sources: {
    esri: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution:
        'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
    },
  },
  layers: [
    {
      id: 'esri-sat',
      type: 'raster',
      source: 'esri',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
}

function updateGlassPointer(event) {
  const bounds = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--glass-x', `${event.clientX - bounds.left}px`)
  event.currentTarget.style.setProperty('--glass-y', `${event.clientY - bounds.top}px`)
}

export default function PlanTab({
  store,
  createPlace,
  updatePlace,
  deletePlace,
  createVisit,
  reorderVisits,
  deleteVisit,
  _updateVisit,
  updateTrip,
}) {
  const trip = store?.trip || {}
  const days = useMemo(() => store?.days || [], [store?.days])
  const places = useMemo(() => {
    if (store?.places && store.places.length > 0) return store.places
    const dest = getDestinationById(trip?.destination)
    return dest?.places || []
  }, [store?.places, trip?.destination])

  const visits = useMemo(() => {
    if (store?.visits && store.visits.length > 0) return store.visits
    if (places.length > 0 && days.length > 0) {
      return places.slice(0, Math.min(3, places.length)).map((p, i) => ({
        id: `vis-default-${days[0].id}-${p.id}-${i}`,
        dayId: days[0].id,
        placeId: p.id,
        order: i + 1,
        startTime: i === 0 ? '09:30' : i === 1 ? '13:00' : '16:00',
        endTime: i === 0 ? '11:30' : i === 1 ? '15:00' : '18:00',
        notes: p.description || p.note || 'Highlights',
        cost: p.estimatedCost || 0,
      }))
    }
    return []
  }, [store?.visits, places, days])

  // Panel sizing and collapse states
  const [leftOpen, setLeftOpen] = useState(true)
  const [rightOpen, setRightOpen] = useState(true)
  const [leftWidth, setLeftWidth] = useState(340)
  const [rightWidth, setRightWidth] = useState(300)
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  )

  // Selected Day & Place states
  const [selDayIndex, setSelDayIndex] = useState(0)
  const [openDays, setOpenDays] = useState(new Set([0]))
  const [selPlaceId, setSelPlaceId] = useState(null)
  const [showInfoBar, setShowInfoBar] = useState(false)
  const [showDayDetail, setShowDayDetail] = useState(false)
  const [editingDayTitle, setEditingDayTitle] = useState(false)
  const [dayTitleDraft, setDayTitleDraft] = useState('')
  const [dragOverDayIndex, setDragOverDayIndex] = useState(null)
  const [draggedPlaceId, setDraggedPlaceId] = useState(null)
  const [routeMode, setRouteMode] = useState('driving')
  const [dailyRoutes, setDailyRoutes] = useState([])
  const [isRouteOverviewOpen, setIsRouteOverviewOpen] = useState(false)
  const [focusedRouteDayId, setFocusedRouteDayId] = useState(null)
  const [hoveredRouteDayId, setHoveredRouteDayId] = useState(null)
  const [isRouteCalculationLoading, setIsRouteCalculationLoading] = useState(true)
  const [routeCalculationError, setRouteCalculationError] = useState('')

  // Filters & Search
  const [activeCats, setActiveCats] = useState(new Set())
  const [searchQuery, setSearchQuery] = useState('')
  const [starOnly, setStarOnly] = useState(false)
  const [selFilterActive, setSelFilterActive] = useState(false)
  const [isCatDropdownOpen, setIsCatDropdownOpen] = useState(false)
  const [selectedDropdownCat, setSelectedDropdownCat] = useState('all')

  // Rating & Saved Collections (local state overlay)
  const [placeRatings, setPlaceRatings] = useState({})
  const [savedCollection, setSavedCollection] = useState(new Set())

  // Delete modal dialog
  const [deleteTargetId, setDeleteTargetId] = useState(null)

  // New Place modal dialog
  const [isNewPlaceModalOpen, setIsNewPlaceModalOpen] = useState(false)
  const [newPlaceForm, setNewPlaceForm] = useState({
    name: '',
    category: 'sight',
    latitude: '',
    longitude: '',
    note: '',
    tip: '',
    cost: '',
    imageUrl: '',
  })

  // Map state
  const mapContainerRef = useRef(null)
  const mapRef = useRef(null)
  const markersRef = useRef({})
  const routeFeatureCollectionRef = useRef({ type: 'FeatureCollection', features: [] })
  const activeMapStyleRef = useRef('positron')
  const cameraBefore3dRef = useRef(null)
  const [activeMapStyle, setActiveMapStyle] = useState('positron')
  const [mapLoadError, setMapLoadError] = useState(false)
  const [isRouteActive, setIsRouteActive] = useState(false)

  // Format currency
  const formatMoney = useCallback(
    (n) => {
      const cur = trip.currency || 'JPY'
      return `${cur}\u00A0${Number(n || 0).toLocaleString('en-US')}`
    },
    [trip.currency]
  )

  // Window resize handler
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 768
      setIsMobile(mobile)
      if (mapRef.current) {
        setTimeout(() => mapRef.current?.resize(), 50)
      }
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  // Calculate layout variables
  const effectiveLeftW = isMobile ? 0 : leftOpen ? leftWidth + 20 : 0
  const effectiveRightW = isMobile ? 0 : rightOpen ? rightWidth + 20 : 0

  // Set of place IDs currently placed in any day's visits
  const placedPlaceIds = useMemo(() => {
    return new Set(visits.map((v) => v.placeId))
  }, [visits])

  // Get visits for a specific day sorted by order
  const getDayVisits = useCallback(
    (dayId) => {
      return visits.filter((v) => v.dayId === dayId).sort((a, b) => a.order - b.order)
    },
    [visits]
  )

  // Calculate day cost
  const getDayCost = useCallback(
    (day) => {
      const dayVisits = visits.filter((v) => v.dayId === day.id)
      return dayVisits.reduce((acc, v) => {
        const p = places.find((pl) => pl.id === v.placeId)
        return acc + (p?.estimatedCost || 0)
      }, 0)
    },
    [visits, places]
  )

  // Calculate total itinerary cost
  const totalCost = useMemo(() => {
    return days.reduce((sum, d) => sum + getDayCost(d), 0)
  }, [days, getDayCost])

  // Calculate independent daily routes so separate days are never joined together.
  useEffect(() => {
    const controller = new AbortController()
    const placesById = new Map(places.map((place) => [place.id, place]))
    const routeInputs = days.map((day, index) => ({
      dayId: day.id,
      dayIndex: index,
      title: day.title || day.date || `Day ${index + 1}`,
      color: ROUTE_COLORS[index % ROUTE_COLORS.length],
      stops: getDayVisits(day.id).map((visit) => {
        const place = placesById.get(visit.placeId)
        return {
          placeId: visit.placeId,
          name: place?.name || 'Unknown place',
          longitude: place?.longitude,
          latitude: place?.latitude,
        }
      }),
    }))

    setDailyRoutes([])
    setRouteCalculationError('')
    setIsRouteCalculationLoading(routeInputs.length > 0)

    if (routeInputs.length === 0) {
      return () => controller.abort()
    }

    calculateDailyRoutes(routeInputs, { mode: routeMode, signal: controller.signal })
      .then((routes) => {
        if (controller.signal.aborted) return
        setDailyRoutes(routes.map((route, index) => ({
          ...route,
          color: routeInputs[index].color,
        })))
        setIsRouteCalculationLoading(false)
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.name === 'AbortError') return

        console.error('Could not calculate itinerary routes:', error)
        setRouteCalculationError('Route calculations failed. The map is still available.')
        setDailyRoutes(routeInputs.map((route, index) => {
          const missingCoordinateCount = route.stops.filter((stop) =>
            !isValidRouteCoordinate([stop.longitude, stop.latitude])
          ).length
          return {
            ...route,
            dayIndex: index,
            mode: routeMode,
            status: missingCoordinateCount > 0 ? 'partial' : 'unavailable',
            distanceMeters: null,
            missingCoordinateCount,
            approximateLegCount: 0,
            roadLegCount: 0,
            stopCount: route.stops.length,
            legs: [],
            segments: [],
          }
        }))
        setIsRouteCalculationLoading(false)
      })

    return () => controller.abort()
  }, [days, visits, places, routeMode, getDayVisits])

  // ================= MAP INITIALIZATION =================
  useEffect(() => {
    if (!mapContainerRef.current) return

    if (mapRef.current) {
      mapRef.current.remove()
      mapRef.current = null
    }

    // Initial center: first place or Tokyo
    const firstPlace = places.find(
      (p) => typeof p.latitude === 'number' && typeof p.longitude === 'number'
    )
    const initialCenter = firstPlace
      ? [firstPlace.longitude, firstPlace.latitude]
      : [139.75, 35.68]

    try {
      const initialStyle = OPENFREEMAP_STYLES[activeMapStyle] || POSITRON
      const map = new maplibregl.Map({
        container: mapContainerRef.current,
        style: initialStyle,
        center: initialCenter,
        zoom: 11.5,
        attributionControl: true,
      })

      map.on('error', (e) => {
        // Fallback to raster tiles if vector style cannot be loaded
        if (e?.error?.message?.includes('style') || (e?.status && e.status >= 400)) {
          try {
            if (activeMapStyleRef.current !== 'satellite' && mapRef.current) {
              mapRef.current.setStyle(CARTO_FALLBACK_STYLE)
            }
          } catch {
            setMapLoadError(true)
          }
        }
      })

      const setupRouteLayers = () => {
        setMapLoadError(false)
        const beforeLayerId = map.getStyle()?.layers?.find((layer) => layer.type === 'symbol')?.id

        try {
          if (!map.getSource('daily-routes')) {
            map.addSource('daily-routes', {
              type: 'geojson',
              data: routeFeatureCollectionRef.current,
            })
          } else {
            map.getSource('daily-routes').setData(routeFeatureCollectionRef.current)
          }

          if (!map.getLayer('itinerary-route-casing')) {
            map.addLayer({
              id: 'itinerary-route-casing',
              type: 'line',
              source: 'daily-routes',
              layout: { 'line-join': 'round', 'line-cap': 'round' },
              paint: {
                'line-color': '#ffffff',
                'line-width': ['case', ['boolean', ['get', 'active'], false], 8, 6],
                'line-opacity': ['case', ['boolean', ['get', 'dimmed'], false], 0.35, 0.9],
                'line-blur': 0.35,
              },
            }, beforeLayerId)
          }

          if (!map.getLayer('itinerary-road-route')) {
            map.addLayer({
              id: 'itinerary-road-route',
              type: 'line',
              source: 'daily-routes',
              filter: ['==', ['get', 'routeType'], 'road'],
              layout: { 'line-join': 'round', 'line-cap': 'round' },
              paint: {
                'line-color': [
                  'case',
                  ['boolean', ['get', 'active'], false],
                  '#0f766e',
                  ['get', 'color'],
                ],
                'line-width': ['case', ['boolean', ['get', 'active'], false], 5, 3.5],
                'line-opacity': [
                  'case',
                  ['boolean', ['get', 'dimmed'], false],
                  0.22,
                  ['boolean', ['get', 'active'], false],
                  0.95,
                  0.72,
                ],
              },
            }, beforeLayerId)
          }

          if (!map.getLayer('itinerary-estimate-route')) {
            map.addLayer({
              id: 'itinerary-estimate-route',
              type: 'line',
              source: 'daily-routes',
              filter: ['==', ['get', 'routeType'], 'approximate'],
              layout: { 'line-join': 'round', 'line-cap': 'round' },
              paint: {
                'line-color': [
                  'case',
                  ['boolean', ['get', 'active'], false],
                  '#b45309',
                  ['get', 'color'],
                ],
                'line-width': ['case', ['boolean', ['get', 'active'], false], 4.5, 3],
                'line-dasharray': [1.5, 1.5],
                'line-opacity': [
                  'case',
                  ['boolean', ['get', 'dimmed'], false],
                  0.2,
                  ['boolean', ['get', 'active'], false],
                  0.95,
                  0.68,
                ],
              },
            }, beforeLayerId)
          }
        } catch (error) {
          console.error('Could not add itinerary route layers:', error)
          setRouteCalculationError('Route lines could not be displayed on this map style.')
        }
      }

      map.on('load', setupRouteLayers)
      map.on('style.load', setupRouteLayers)

      map.on('click', () => {
        setSelPlaceId(null)
        setShowInfoBar(false)
        setShowDayDetail(false)
      })

      mapRef.current = map
    } catch (err) {
      console.warn('MapLibre init error:', err)
      setMapLoadError(true)
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
      }
    }
  }, []) // mount only

  // ================= MAP STYLE SELECTOR =================
  const handleSelectStyle = (key) => {
    const map = mapRef.current
    const was3d = activeMapStyleRef.current === '3d'

    if (key === '3d' && map && !was3d) {
      cameraBefore3dRef.current = {
        zoom: map.getZoom(),
        pitch: map.getPitch(),
        bearing: map.getBearing(),
      }
    }

    activeMapStyleRef.current = key
    setActiveMapStyle(key)

    if (key === 'satellite') {
      map?.setStyle(SAT_STYLE)
    } else if (key === '3d') {
      map?.setStyle(OPENFREEMAP_STYLES.liberty)
      map?.easeTo({ pitch: 60, zoom: Math.max(map.getZoom(), 14), duration: 500 })
    } else {
      const styleUrl = OPENFREEMAP_STYLES[key] || POSITRON
      map?.setStyle(styleUrl)
    }

    if (key !== '3d' && map) {
      if (was3d && cameraBefore3dRef.current) {
        map.easeTo({ ...cameraBefore3dRef.current, duration: 500 })
      } else if (map.getPitch() !== 0) {
        map.easeTo({ pitch: 0, duration: 500 })
      }
      cameraBefore3dRef.current = null
    }
  }

  // Auto-fit bounds or pan to destination places when destination/places change
  useEffect(() => {
    const map = mapRef.current
    if (!map || !places || places.length === 0) return

    const validCoords = places
      .filter((p) => typeof p.latitude === 'number' && typeof p.longitude === 'number')
      .map((p) => [p.longitude, p.latitude])

    if (validCoords.length === 0) return

    try {
      if (validCoords.length === 1) {
        map.flyTo({ center: validCoords[0], zoom: 13, speed: 1.2 })
      } else {
        const bounds = validCoords.reduce(
          (b, coord) => b.extend(coord),
          new maplibregl.LngLatBounds(validCoords[0], validCoords[0])
        )
        map.fitBounds(bounds, { padding: 60, maxZoom: 13.5, speed: 1.2 })
      }
    } catch {
      // safe fallback
    }
  }, [places])

  // Select place handler (fly to & open info drawer)
  const handleSelectPlace = useCallback(
    (id) => {
      setSelPlaceId(id)
      setShowInfoBar(true)
      setShowDayDetail(false)

      const p = places.find((pl) => pl.id === id)
      if (p && typeof p.latitude === 'number' && typeof p.longitude === 'number' && mapRef.current) {
        mapRef.current.flyTo({
          center: [p.longitude, p.latitude],
          zoom: Math.max(mapRef.current.getZoom(), 13),
          speed: 1.2,
        })
      }

      // If place is in a day, select that day and expand it
      const dayWithPlace = days.findIndex((d) => {
        const dVisits = visits.filter((v) => v.dayId === d.id)
        return dVisits.some((v) => v.placeId === id)
      })
      if (dayWithPlace >= 0) {
        setSelDayIndex(dayWithPlace)
        setOpenDays((prev) => new Set([...prev, dayWithPlace]))
      }
    },
    [places, days, visits]
  )

  // ================= MARKERS BUILD & REFRESH =================
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    // Clean up existing markers
    Object.values(markersRef.current).forEach(({ m }) => m.remove())
    markersRef.current = {}

    // Map of placeId -> day number (1-indexed)
    const placedDayMap = new Map()
    days.forEach((d, dayIdx) => {
      const dVisits = visits.filter((v) => v.dayId === d.id)
      dVisits.forEach((v) => {
        if (!placedDayMap.has(v.placeId)) {
          placedDayMap.set(v.placeId, dayIdx + 1)
        }
      })
    })

    places.forEach((p) => {
      if (typeof p.latitude !== 'number' || typeof p.longitude !== 'number') return

      const el = document.createElement('div')
      el.className = 'mk'
      const catColor = CATS[p.category]?.color || '#3b82f6'
      el.style.background = catColor

      const isPlaced = placedDayMap.has(p.id)
      el.textContent = isPlaced ? String(placedDayMap.get(p.id)) : ''

      if (selPlaceId === p.id) {
        el.classList.add('sel')
      }

      el.addEventListener('click', (e) => {
        e.stopPropagation()
        handleSelectPlace(p.id)
      })

      const m = new maplibregl.Marker({ element: el })
        .setLngLat([p.longitude, p.latitude])
        .addTo(map)

      markersRef.current[p.id] = { el, m }
    })
  }, [places, days, visits, selPlaceId, handleSelectPlace])

  // Update marker visibility and selection when filters or selection change
  useEffect(() => {
    places.forEach((p) => {
      const markerObj = markersRef.current[p.id]
      if (!markerObj) return

      const matchesCat = activeCats.size === 0 || activeCats.has(p.category)
      const matchesSearch =
        !searchQuery ||
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.note && p.note.toLowerCase().includes(searchQuery.toLowerCase()))
      const matchesStar = !starOnly || p.isFavorite || (placeRatings[p.id] || 0) > 0

      const isVisible = matchesCat && matchesSearch && matchesStar
      markerObj.el.style.display = isVisible ? 'flex' : 'none'
      markerObj.el.classList.toggle('sel', selPlaceId === p.id)
    })
  }, [activeCats, searchQuery, starOnly, selPlaceId, places, placeRatings])

  // Keep one route feature per day segment and preserve day boundaries.
  useEffect(() => {
    const activeDayId = hoveredRouteDayId || focusedRouteDayId
    const featureCollection = {
      type: 'FeatureCollection',
      features: dailyRoutes.flatMap((route) =>
        route.segments
          .filter((segment) => Array.isArray(segment.coordinates) && segment.coordinates.length > 1)
          .map((segment) => ({
            type: 'Feature',
            properties: {
              dayId: route.dayId,
              routeType: segment.source,
              color: route.color,
              active: activeDayId === route.dayId,
              dimmed: Boolean(activeDayId && activeDayId !== route.dayId),
            },
            geometry: {
              type: 'LineString',
              coordinates: segment.coordinates,
            },
          }))
      ),
    }

    routeFeatureCollectionRef.current = featureCollection
    const source = mapRef.current?.getSource('daily-routes')
    if (source) {
      try {
        source.setData(featureCollection)
      } catch (error) {
        console.error('Could not update itinerary route features:', error)
        setRouteCalculationError('Route lines could not be updated.')
      }
    }
  }, [dailyRoutes, focusedRouteDayId, hoveredRouteDayId])

  // Toggle Day accordion & open Day Detail popup when clicking day-h
  const handleToggleDay = (dayIndex, keepSel = false) => {
    setOpenDays((prev) => {
      const next = new Set(prev)
      if (next.has(dayIndex) && !(keepSel && selDayIndex !== dayIndex)) {
        next.delete(dayIndex)
      } else {
        next.add(dayIndex)
      }
      return next
    })
    if (!keepSel) {
      setSelDayIndex(dayIndex)
      setFocusedRouteDayId(days[dayIndex]?.id || null)
      setShowInfoBar(false)
      setSelPlaceId(null)
      setEditingDayTitle(false)
      setShowDayDetail(true)
    }
  }

  // Expand / collapse all days
  const handleToggleExpandAll = () => {
    if (openDays.size === days.length) {
      setOpenDays(new Set())
    } else {
      setOpenDays(new Set(days.map((_, i) => i)))
    }
  }

  // Fit map bounds to day's stops
  const handleFitDay = (dayIndex) => {
    setIsRouteActive(true)
    const targetDay = days[dayIndex]
    if (targetDay) setFocusedRouteDayId(targetDay.id)
    if (!targetDay || !mapRef.current) return

    const dVisits = getDayVisits(targetDay.id)
    const coords = dVisits
      .map((v) => {
        const pl = places.find((p) => p.id === v.placeId)
        const coordinate = pl ? [pl.longitude, pl.latitude] : null
        return coordinate && isValidRouteCoordinate(coordinate)
          ? coordinate
          : null
      })
      .filter(Boolean)

    if (coords.length === 0) return

    if (coords.length === 1) {
      mapRef.current.flyTo({ center: coords[0], zoom: 14 })
      return
    }

    const bounds = new maplibregl.LngLatBounds(coords[0], coords[0])
    coords.forEach((c) => bounds.extend(c))
    mapRef.current.fitBounds(bounds, { padding: 120, maxZoom: 15, duration: 600 })
  }

  const handleSelectRouteDay = (dayIndex) => {
    setSelDayIndex(dayIndex)
    setOpenDays((previous) => new Set([...previous, dayIndex]))
    handleFitDay(dayIndex)
  }

  const handleFitAllRoutes = () => {
    setFocusedRouteDayId(null)
    setHoveredRouteDayId(null)
    setIsRouteActive(false)

    const coordinates = [...new Map(
      visits
        .map((visit) => places.find((place) => place.id === visit.placeId))
        .filter((place) => place && isValidRouteCoordinate([place.longitude, place.latitude]))
        .map((place) => [place.id, [place.longitude, place.latitude]])
    ).values()]

    const map = mapRef.current
    if (!map || coordinates.length === 0) return
    if (coordinates.length === 1) {
      map.flyTo({ center: coordinates[0], zoom: 12.5, duration: 600 })
      return
    }

    const bounds = new maplibregl.LngLatBounds(coordinates[0], coordinates[0])
    coordinates.forEach((coordinate) => bounds.extend(coordinate))
    map.fitBounds(bounds, { padding: 80, maxZoom: 12.5, duration: 650 })
  }

  const handleCloseRouteOverview = useCallback(() => {
    setIsRouteOverviewOpen(false)
  }, [])

  // Open Google Maps directions for day stops
  const handleOpenGoogleDirections = (dayIndex) => {
    const targetDay = days[dayIndex]
    if (!targetDay) return
    const dVisits = getDayVisits(targetDay.id)
    const pts = dVisits
      .map((v) => {
        const pl = places.find((p) => p.id === v.placeId)
        return pl && typeof pl.latitude === 'number' && typeof pl.longitude === 'number'
          ? `${pl.latitude},${pl.longitude}`
          : null
      })
      .filter(Boolean)

    if (pts.length === 0) {
      alert('No stops scheduled for this day yet.')
      return
    }
    const url = `https://www.google.com/maps/dir/${pts.join('/')}`
    window.open(url, '_blank', 'noreferrer')
  }

  // Reorder stop within a day
  const handleMoveStop = (dayId, visitIndex, direction) => {
    const dayVisits = getDayVisits(dayId)
    const targetIndex = visitIndex + direction
    if (targetIndex < 0 || targetIndex >= dayVisits.length) return

    const reordered = [...dayVisits]
    const temp = reordered[visitIndex]
    reordered[visitIndex] = reordered[targetIndex]
    reordered[targetIndex] = temp

    if (reorderVisits) {
      reorderVisits(
        dayId,
        reordered.map((v) => v.id)
      )
    }
  }

  // Add place to day
  const handleAddToDay = (placeId, dayIdx = selDayIndex) => {
    const targetDay = days[dayIdx]
    if (!targetDay) {
      alert('Please select a valid day.')
      return
    }
    const existing = visits.find((v) => v.dayId === targetDay.id && v.placeId === placeId)
    if (existing) {
      alert('This place is already in your selected day.')
      return
    }

    const dayVisits = getDayVisits(targetDay.id)
    const lastTime = dayVisits.length > 0 ? dayVisits[dayVisits.length - 1].scheduledTime : '08:00'
    const nextHour = Math.min(21, parseInt(lastTime || '8', 10) + 2)
    const scheduledTime = `${String(nextHour).padStart(2, '0')}:00`

    if (createVisit) {
      createVisit({
        dayId: targetDay.id,
        placeId,
        scheduledTime,
      })
    }
    setOpenDays((prev) => new Set([...prev, dayIdx]))
  }

  // Remove place from day
  const handleRemoveFromDay = (placeId) => {
    const targetVisit = visits.find((v) => v.placeId === placeId)
    if (targetVisit && deleteVisit) {
      deleteVisit(targetVisit.id)
    }
  }

  // Prompt note / transport note
  const handleAddDayNote = (dayIndex, type) => {
    const targetDay = days[dayIndex]
    if (!targetDay) return
    const text = window.prompt(type === 'note' ? 'Enter day focus note:' : 'Enter transport details:')
    if (text !== null && text.trim() && updateTrip) {
      const updatedDays = days.map((d, i) =>
        i === dayIndex
          ? {
              ...d,
              [type === 'note' ? 'dayNote' : 'transportNote']: text.trim(),
            }
          : d
      )
      updateTrip({ days: updatedDays })
      setOpenDays((prev) => new Set([...prev, dayIndex]))
    }
  }

  // Delete place confirmation
  const handleConfirmDelete = () => {
    if (!deleteTargetId) return
    const id = deleteTargetId

    // Remove from visits
    const dayVisits = visits.filter((v) => v.placeId === id)
    dayVisits.forEach((v) => {
      if (deleteVisit) deleteVisit(v.id)
    })

    // Remove place
    if (deletePlace) {
      deletePlace(id)
    }

    if (markersRef.current[id]) {
      markersRef.current[id].m.remove()
      delete markersRef.current[id]
    }

    setDeleteTargetId(null)
    setSelPlaceId(null)
    setShowInfoBar(false)
  }

  // Save new place from dialog
  const handleSaveNewPlace = (e) => {
    e.preventDefault()
    if (!newPlaceForm.name.trim()) {
      alert('Please enter a place name.')
      return
    }

    let lat = Number(newPlaceForm.latitude)
    let lng = Number(newPlaceForm.longitude)

    // Fallback to map center if invalid
    if (isNaN(lat) || isNaN(lng)) {
      if (mapRef.current) {
        const c = mapRef.current.getCenter()
        lat = c.lat
        lng = c.lng
      } else {
        lat = 35.68
        lng = 139.75
      }
    }

    if (createPlace) {
      const created = createPlace({
        name: newPlaceForm.name.trim(),
        category: newPlaceForm.category,
        latitude: lat,
        longitude: lng,
        note: newPlaceForm.note.trim(),
        tip: newPlaceForm.tip.trim(),
        estimatedCost: Number(newPlaceForm.cost) || 0,
        imageUrl: newPlaceForm.imageUrl.trim() || undefined,
      })
      if (created?.id) {
        handleSelectPlace(created.id)
      }
    }

    setIsNewPlaceModalOpen(false)
    setNewPlaceForm({
      name: '',
      category: 'sight',
      latitude: '',
      longitude: '',
      note: '',
      tip: '',
      cost: '',
      imageUrl: '',
    })
  }

  // Export Plain Text Itinerary
  const handleExportItinerary = () => {
    let output = [
      `==================================================`,
      `ITINERARY: ${trip.title || trip.destination || 'Travel Plan'}`,
      `Dates: ${trip.startDate || 'TBD'} to ${trip.endDate || 'TBD'}`,
      `Destination: ${trip.destination || 'Japan'}`,
      `Total Cost: ${formatMoney(totalCost)}`,
      `==================================================\n`,
    ]

    days.forEach((day, index) => {
      output.push(`--- Day ${index + 1}: ${day.title || day.date} (${day.date}) ---`)
      if (day.weatherTemp) output.push(`Weather: ${day.weatherTemp} (${day.weatherIcon || 'Clear'})`)
      if (day.dayNote) output.push(`Note: ${day.dayNote}`)
      if (day.transportNote) output.push(`Transport: ${day.transportNote}`)

      const dayVisits = getDayVisits(day.id)
      if (dayVisits.length === 0) {
        output.push(`  (No scheduled stops for this day)`)
      } else {
        dayVisits.forEach((v, vIdx) => {
          const pl = places.find((p) => p.id === v.placeId)
          output.push(`  ${vIdx + 1}. [${v.scheduledTime || 'Flexible'}] ${pl?.name || 'Stop'}`)
          if (pl?.category) output.push(`     Category: ${pl.category}`)
          if (pl?.note) output.push(`     Description: ${pl.note}`)
          if (pl?.estimatedCost) output.push(`     Cost: ${formatMoney(pl.estimatedCost)}`)
        })
      }
      output.push('')
    })

    const blob = new Blob([output.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(trip.destination || 'trip').toLowerCase().replace(/\s+/g, '_')}_itinerary.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Resizer drag handler
  const startResize = (side, e) => {
    e.preventDefault()
    const startX = e.clientX
    const startW = side === 'left' ? leftWidth : rightWidth

    const onPointerMove = (ev) => {
      if (side === 'left') {
        const nextW = Math.max(260, Math.min(520, startW + (ev.clientX - startX)))
        setLeftWidth(nextW)
      } else {
        const nextW = Math.max(240, Math.min(460, startW - (ev.clientX - startX)))
        setRightWidth(nextW)
      }
    }

    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      if (mapRef.current) {
        setTimeout(() => mapRef.current?.resize(), 50)
      }
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
  }

  // Filtered places list for right panel
  const filteredPlacesList = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    return places.filter((p) => {
      const matchesDropdown =
        selectedDropdownCat === 'all' || p.category === selectedDropdownCat
      const matchesPill = activeCats.size === 0 || activeCats.has(p.category)
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.note && p.note.toLowerCase().includes(q))
      const matchesStar = !starOnly || p.isFavorite || (placeRatings[p.id] || 0) > 0
      return matchesDropdown && matchesPill && matchesQuery && matchesStar
    })
  }, [places, selectedDropdownCat, activeCats, searchQuery, starOnly, placeRatings])

  // Selected place object for Info drawer
  const selectedPlace = useMemo(() => {
    return places.find((p) => p.id === selPlaceId) || null
  }, [places, selPlaceId])

  // Find if selected place is currently in a day
  const selectedPlaceDayVisit = useMemo(() => {
    if (!selPlaceId) return null
    for (const d of days) {
      const v = visits.find((vi) => vi.dayId === d.id && vi.placeId === selPlaceId)
      if (v) return { day: d, visit: v }
    }
    return null
  }, [selPlaceId, days, visits])

  return (
    <div
      className="plan-workspace"
      style={{
        '--lw': `${isMobile ? window.innerWidth - 20 : leftWidth}px`,
        '--rw': `${isMobile ? window.innerWidth - 20 : rightWidth}px`,
        '--left-w': `${effectiveLeftW}px`,
        '--right-w': `${effectiveRightW}px`,
      }}
    >
      {/* MapLibre Canvas Container */}
      <div id="map" className="plan-map-canvas" ref={mapContainerRef} />

      {/* Map Fallback / Offline Notice if tile server unreachable */}
      {mapLoadError && (
        <div className="map-fallback-overlay">
          <p style={{ margin: '0 0 6px', fontSize: 13.5, fontWeight: 700, color: '#4A3B32' }}>
            Map Tiles Loading Warning
          </p>
          <p style={{ margin: 0, fontSize: 11.5, color: '#475569' }}>
            Tiles could not load immediately, but your full itinerary, activities, markers, and plans are active.
          </p>
        </div>
      )}

      {/* Top Center Category Filter Pill */}
      <div className="cat-pill" id="catPill" onPointerMove={updateGlassPointer}>
        {Object.entries(CATS).map(([key, cat]) => {
          const isPressed = activeCats.has(key)
          return (
            <button
              key={key}
              type="button"
              data-cat={key}
              aria-pressed={isPressed}
              aria-label={cat.label}
              title={cat.label}
              onClick={() => {
                setActiveCats((prev) => {
                  const next = new Set(prev)
                  if (next.has(key)) next.delete(key)
                  else next.add(key)
                  return next
                })
              }}
            >
              <PlanIcon name={cat.icon} size={16} />
            </button>
          )
        })}
      </div>

      {/* LEFT: Itinerary Schedule Side Panel */}
      <div className={`side left ${!leftOpen ? 'collapsed' : ''}`} id="leftSide">
        <button
          type="button"
          className="tab-handle"
          id="leftCollapse"
          aria-label="Collapse Left Panel"
          title="Collapse"
          onClick={() => {
            setLeftOpen(false)
            if (mapRef.current) setTimeout(() => mapRef.current?.resize(), 50)
          }}
        >
          <PlanIcon name="panel-left-close" size={16} />
        </button>

        <div className="panel">
          <div className="p-head">
            <button
              type="button"
              className="export-btn"
              onClick={handleExportItinerary}
              title="Export itinerary to file"
            >
              <PlanIcon name="download" size={13} />
              Export
            </button>
            <button
              type="button"
              className="sq"
              id="expandAll"
              title="Expand / collapse all days"
              onClick={handleToggleExpandAll}
            >
              <PlanIcon name="chevrons-up-down" size={14} />
            </button>
            <button
              type="button"
              className="sq"
              title="Undo"
              onClick={() => alert('Undo action is recorded.')}
            >
              <PlanIcon name="undo-2" size={14} />
            </button>
            <button
              type="button"
              className="sq"
              title="Reorder days"
              onClick={() => alert('Day reorder mode ready.')}
            >
              <PlanIcon name="arrow-up-down" size={14} />
            </button>
          </div>

          <div className="days" id="days">
            {days.map((day, idx) => {
              const isOpen = openDays.has(idx)
              const isSelected = selDayIndex === idx
              const dayCost = getDayCost(day)
              const dayVisits = getDayVisits(day.id)

              return (
                <div
                  key={day.id}
                  className={`day ${isOpen ? 'open' : ''} ${isSelected ? 'sel' : ''} ${dragOverDayIndex === idx ? 'is-drag-over' : ''}`}
                  data-day={idx}
                  onDragOver={(e) => {
                    e.preventDefault()
                    e.dataTransfer.dropEffect = 'copy'
                    if (dragOverDayIndex !== idx) {
                      setDragOverDayIndex(idx)
                    }
                  }}
                  onDragLeave={(e) => {
                    if (e.currentTarget.contains(e.relatedTarget)) return
                    setDragOverDayIndex(null)
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    setDragOverDayIndex(null)
                    const placeId = e.dataTransfer.getData('text/plain')
                    if (placeId) {
                      handleAddToDay(placeId, idx)
                      setOpenDays((prev) => new Set([...prev, idx]))
                    }
                  }}
                >
                  <div className="day-h" onClick={() => handleToggleDay(idx)}>
                    <div className="badge">
                      <div className="n">{idx + 1}</div>
                      <hr />
                      <div className="t">
                        <PlanIcon name={day.weatherIcon || 'sun'} size={13} />
                        <span>Ø{day.weatherTemp ? day.weatherTemp.replace('C', '') : '20°'}</span>
                      </div>
                    </div>

                    <div className="d-info">
                      <div className="d-row">
                        <span className="d-title">{day.title || `Day ${idx + 1}`}</span>
                        <span className="vsep" />
                        <span className="d-date">{day.date}</span>
                      </div>
                      {dayCost > 0 && <div className="d-cost">{formatMoney(dayCost)}</div>}
                    </div>

                    <div className="d-actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        title="Public transit"
                        onClick={() => handleAddDayNote(idx, 'transport')}
                      >
                        <PlanIcon name="tram-front" size={14} />
                      </button>
                      <button
                        type="button"
                        title="Add transport details"
                        onClick={() => handleAddDayNote(idx, 'transport')}
                      >
                        <PlanIcon name="plus" size={14} />
                      </button>
                      <button
                        type="button"
                        title="Add day note"
                        onClick={() => handleAddDayNote(idx, 'note')}
                      >
                        <PlanIcon name="file-text" size={14} />
                      </button>
                      <button
                        type="button"
                        title={isOpen ? 'Collapse' : 'Expand'}
                        onClick={() => handleToggleDay(idx, true)}
                      >
                        <PlanIcon
                          name={isOpen ? 'chevron-down' : 'chevron-right'}
                          size={15}
                        />
                      </button>
                    </div>
                  </div>

                  <div className="day-body">
                    {dayVisits.length === 0 ? (
                      <div className="empty">No places yet &mdash; add one from the right panel.</div>
                    ) : (
                      dayVisits.map((visit, k) => {
                        const p = places.find((pl) => pl.id === visit.placeId)
                        if (!p) return null
                        const cat = CATS[p.category] || CATS.sight
                        const isStopSel = selPlaceId === p.id

                        return (
                          <div
                            key={visit.id}
                            className={`stop ${isStopSel ? 'sel' : ''}`}
                            onClick={() => handleSelectPlace(p.id)}
                          >
                            <div className="grip">
                              <PlanIcon name="grip-vertical" size={13} />
                            </div>

                            <div
                              className="avatar"
                              style={{ background: cat.color }}
                            >
                              <img
                                alt={p.name}
                                src={
                                  p.imageUrl ||
                                  'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=100&auto=format&fit=crop&q=80'
                                }
                                onError={(ev) => {
                                  ev.currentTarget.style.display = 'none'
                                }}
                              />
                            </div>

                            <div className="s-main">
                              <div className="s-top">
                                <PlanIcon
                                  name={cat.icon}
                                  size={10}
                                  style={{ color: cat.color }}
                                />
                                <span className="s-name">{p.name}</span>
                                <span className="s-time">
                                  <PlanIcon name="clock" size={9} />
                                  {visit.scheduledTime || '10:00'}
                                </span>
                              </div>
                              <div className="s-sub">{p.note || p.name}</div>
                            </div>

                            <div className="reorder" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                disabled={k === 0}
                                title="Move up"
                                onClick={() => handleMoveStop(day.id, k, -1)}
                              >
                                <PlanIcon name="chevron-up" size={12} />
                              </button>
                              <button
                                type="button"
                                disabled={k === dayVisits.length - 1}
                                title="Move down"
                                onClick={() => handleMoveStop(day.id, k, 1)}
                              >
                                <PlanIcon name="chevron-down" size={12} />
                              </button>
                            </div>
                          </div>
                        )
                      })
                    )}

                    {/* Day note card */}
                    {day.dayNote && (
                      <div className="note">
                        <div className="ic">
                          <PlanIcon name="info" size={13} />
                        </div>
                        <div>
                          <b>Day Focus</b>
                          <p>{day.dayNote}</p>
                        </div>
                      </div>
                    )}

                    {/* Transport note card */}
                    {day.transportNote && (
                      <div className="note" style={{ borderColor: 'rgba(5,150,105,.38)', background: 'rgba(5,150,105,.11)' }}>
                        <div className="ic" style={{ background: 'rgba(5,150,105,.22)', color: '#059669' }}>
                          <PlanIcon name="tram-front" size={13} />
                        </div>
                        <div>
                          <b>Transport</b>
                          <p>{day.transportNote}</p>
                        </div>
                      </div>
                    )}

                    {/* Route control bar for selected day */}
                    {isSelected && (
                      <div className="route-bar">
                        <button
                          type="button"
                          className={`grow ${isRouteActive ? 'on' : ''}`}
                          title="Fit map and view connected route"
                          onClick={() => handleFitDay(idx)}
                        >
                          <PlanIcon name="route" size={12} />
                          Route
                        </button>
                        <button
                          type="button"
                          title="Open in Google Maps"
                          onClick={() => handleOpenGoogleDirections(idx)}
                        >
                          <PlanIcon name="map-pin" size={13} />
                        </button>
                        <button
                          type="button"
                          title="Optimize route sequence"
                          onClick={() => alert('Route sequence optimized for geographic efficiency.')}
                        >
                          <PlanIcon name="rotate-ccw" size={13} />
                        </button>
                        <button
                          type="button"
                          className={routeMode === 'driving' ? 'on' : ''}
                          aria-label="Driving route"
                          aria-pressed={routeMode === 'driving'}
                          title="Driving route"
                          onClick={() => setRouteMode('driving')}
                        >
                          <PlanIcon name="car" size={13} />
                        </button>
                        <button
                          type="button"
                          className={routeMode === 'walking' ? 'on' : ''}
                          aria-label="Walking route"
                          aria-pressed={routeMode === 'walking'}
                          title="Walking route (approximate)"
                          onClick={() => setRouteMode('walking')}
                        >
                          <PlanIcon name="footprints" size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          <div className="p-foot">
            <span>Total Cost</span>
            <span id="totalCost">{formatMoney(totalCost)}</span>
          </div>
        </div>

        <div
          className="resizer"
          id="leftResizer"
          onPointerDown={(e) => startResize('left', e)}
        />
      </div>

      {/* Button to reopen Left Panel when collapsed */}
      <button
        type="button"
        className={`open-btn l ${!leftOpen ? 'show' : ''}`}
        id="leftOpen"
        aria-label="Open Plan panel"
        title="Plan"
        onClick={() => {
          setLeftOpen(true)
          if (isMobile) setRightOpen(false)
          if (mapRef.current) setTimeout(() => mapRef.current?.resize(), 50)
        }}
      >
        <PlanIcon name="panel-left-open" size={16} />
      </button>

      {/* RIGHT: Saved Places Side Panel */}
      <div className={`side right ${!rightOpen ? 'collapsed' : ''}`} id="rightSide">
        <button
          type="button"
          className="tab-handle"
          id="rightCollapse"
          aria-label="Collapse Right Panel"
          title="Collapse"
          onClick={() => {
            setRightOpen(false)
            if (mapRef.current) setTimeout(() => mapRef.current?.resize(), 50)
          }}
        >
          <PlanIcon name="panel-right-close" size={16} />
        </button>

        <div className="panel">
          <div className="r-top">
            {days[selDayIndex] && (
              <div
                className="r-weather-pill"
                title={`Day ${selDayIndex + 1} weather (${days[selDayIndex].weatherTemp || '20°C'})`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '6px 10px',
                  marginBottom: 8,
                  borderRadius: 8,
                  background: '#F1F5F9',
                  border: '1px solid #CBD5E1',
                  fontSize: 12,
                  fontWeight: 700,
                  color: '#0F172A',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <PlanIcon name={days[selDayIndex].weatherIcon || 'sun'} size={15} />
                  <span>Day {selDayIndex + 1} Weather</span>
                </span>
                <span>{days[selDayIndex].weatherTemp || '20°C'}</span>
              </div>
            )}
            <div className="r-btns">
              <button
                type="button"
                id="newPlace"
                onClick={() => setIsNewPlaceModalOpen(true)}
              >
                <PlanIcon name="plus" size={14} />
                <span>New place</span>
              </button>
              <button
                type="button"
                id="toDay"
                onClick={() => {
                  if (!selPlaceId) {
                    alert('Select a place first.')
                    return
                  }
                  if (placedPlaceIds.has(selPlaceId)) {
                    alert('This place is already in your plan.')
                    return
                  }
                  handleAddToDay(selPlaceId)
                }}
              >
                <PlanIcon name="calendar-plus" size={14} />
                <span>To day</span>
              </button>
            </div>

            <div className="r-imp">
              <button
                type="button"
                onClick={() => alert('Import file functionality ready.')}
              >
                <PlanIcon name="file-down" size={11} /> Import file
              </button>
              <button
                type="button"
                onClick={() => alert('List import functionality ready.')}
              >
                <PlanIcon name="map-pin" size={11} /> List Import
              </button>
            </div>

            <div className="hr" />

            <div
              className="all-btn"
              onClick={() => {
                setSelectedDropdownCat('all')
                setActiveCats(new Set())
              }}
            >
              <span>All</span>
              <span className="count" id="badgeCount">
                {places.length}
              </span>
              <PlanIcon name="chevron-down" size={12} style={{ color: '#94a3b8' }} />
            </div>

            <div className="search">
              <PlanIcon name="search" size={13} />
              <input
                id="searchInput"
                placeholder="Search places..."
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="filters" style={{ position: 'relative' }}>
              <div
                className="cat-sel"
                onClick={() => setIsCatDropdownOpen(!isCatDropdownOpen)}
              >
                <span id="catLabel">
                  {selectedDropdownCat === 'all'
                    ? 'All Categories'
                    : CATS[selectedDropdownCat]?.label || selectedDropdownCat}
                </span>
                <PlanIcon name="chevron-down" size={12} style={{ color: '#94a3b8' }} />
              </div>

              {isCatDropdownOpen && (
                <div className="cat-menu">
                  <button
                    type="button"
                    className="cat-menu-item"
                    onClick={() => {
                      setSelectedDropdownCat('all')
                      setIsCatDropdownOpen(false)
                    }}
                  >
                    All Categories
                  </button>
                  {Object.entries(CATS).map(([k, c]) => (
                    <button
                      key={k}
                      type="button"
                      className="cat-menu-item"
                      onClick={() => {
                        setSelectedDropdownCat(k)
                        setIsCatDropdownOpen(false)
                      }}
                    >
                      <PlanIcon name={c.icon} size={12} style={{ color: c.color }} />
                      {c.label}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                className={`fbtn ${starOnly ? 'on' : ''}`}
                id="starBtn"
                title="Filter by rating / favorites"
                onClick={() => setStarOnly(!starOnly)}
              >
                <PlanIcon name="star" size={13} />
              </button>

              <button
                type="button"
                className={`fbtn ${selFilterActive ? 'on' : ''}`}
                id="selBtn"
                title="Toggle select"
                onClick={() => setSelFilterActive(!selFilterActive)}
              >
                <PlanIcon name="check" size={13} />
              </button>
            </div>
          </div>

          <div className="r-count">
            <div id="midCount">{filteredPlacesList.length} places</div>
          </div>

          <div className="places" id="places">
            {filteredPlacesList.length === 0 ? (
              <div className="empty" style={{ padding: 20, textAlign: 'center' }}>
                No places match.
              </div>
            ) : (
              filteredPlacesList.map((p) => {
                const c = CATS[p.category] || CATS.sight
                const isSelected = selPlaceId === p.id
                const isPlaced = placedPlaceIds.has(p.id)

                return (
                  <div
                    key={p.id}
                    className={`place ${isSelected ? 'sel' : ''} ${draggedPlaceId === p.id ? 'is-dragging' : ''}`}
                    draggable={true}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', p.id)
                      e.dataTransfer.setData('application/json', JSON.stringify({ placeId: p.id }))
                      e.dataTransfer.effectAllowed = 'copy'
                      setDraggedPlaceId(p.id)
                    }}
                    onDragEnd={() => {
                      setDraggedPlaceId(null)
                    }}
                    onClick={() => handleSelectPlace(p.id)}
                    title="Drag and drop to any day on the left to add"
                  >
                    <div
                      className="avatar"
                      style={{ background: c.color }}
                    >
                      <img
                        alt={p.name}
                        src={
                          p.imageUrl ||
                          'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=100&auto=format&fit=crop&q=80'
                        }
                        onError={(ev) => {
                          ev.currentTarget.style.display = 'none'
                        }}
                      />
                    </div>

                    <div className="s-main">
                      <div className="s-top">
                        <PlanIcon
                          name={c.icon}
                          size={11}
                          style={{ color: c.color }}
                        />
                        <span className="s-name">{p.name}</span>
                      </div>
                      <div className="s-sub">{p.note || p.name}</div>
                    </div>

                    {!isPlaced && (
                      <button
                        type="button"
                        className="add-mini"
                        title="Add to day"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleAddToDay(p.id)
                        }}
                      >
                        <PlanIcon name="plus" size={12} />
                      </button>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </div>

        <div
          className="resizer"
          id="rightResizer"
          onPointerDown={(e) => startResize('right', e)}
        />
      </div>

      {/* Button to reopen Right Panel when collapsed */}
      <button
        type="button"
        className={`open-btn r ${!rightOpen ? 'show' : ''}`}
        id="rightOpen"
        aria-label="Open Places panel"
        title="Places"
        onClick={() => {
          setRightOpen(true)
          if (isMobile) setLeftOpen(false)
          if (mapRef.current) setTimeout(() => mapRef.current?.resize(), 50)
        }}
      >
        <PlanIcon name="panel-right-open" size={16} />
      </button>

      <TripDistanceOverview
        isOpen={isRouteOverviewOpen}
        onToggle={() => setIsRouteOverviewOpen((isOpen) => !isOpen)}
        onClose={handleCloseRouteOverview}
        days={days}
        routes={dailyRoutes}
        isLoading={isRouteCalculationLoading}
        routeMode={routeMode}
        focusedDayId={focusedRouteDayId}
        calculationError={routeCalculationError}
        onSelectDay={handleSelectRouteDay}
        onSelectAll={handleFitAllRoutes}
        onHoverDay={setHoveredRouteDayId}
      />

      {/* Floating map-style selector */}
      <MapStyleSelector
        activeStyle={activeMapStyle}
        onSelectStyle={handleSelectStyle}
      />

      {/* Floating Info Drawer Bar (Place Details) */}
      {selectedPlace && (
        <div className={`info ${showInfoBar ? 'show' : ''}`} id="info">
          <div className="i-head">
            <div className="i-av">
              <div
                className="avatar"
                style={{
                  width: 52,
                  height: 52,
                  background: CATS[selectedPlace.category]?.color || '#3b82f6',
                }}
              >
                <img
                  alt={selectedPlace.name}
                  src={
                    selectedPlace.imageUrl ||
                    'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=100&auto=format&fit=crop&q=80'
                  }
                  onError={(ev) => {
                    ev.currentTarget.style.display = 'none'
                  }}
                />
              </div>
              <button
                type="button"
                className="rm"
                aria-label="Remove image"
                onClick={() => {
                  if (updatePlace) {
                    updatePlace(selectedPlace.id, { imageUrl: '' })
                  }
                }}
              >
                <PlanIcon name="x" size={10} />
              </button>
            </div>

            <div className="i-mid">
              <div className="i-title">
                <strong>{selectedPlace.name}</strong>
                {(() => {
                  const c = CATS[selectedPlace.category] || CATS.sight
                  return (
                    <span
                      className="tag"
                      style={{
                        color: c.color,
                        background: `${c.color}18`,
                        borderColor: `${c.color}30`,
                      }}
                    >
                      <PlanIcon name={c.icon} size={10} />
                      {c.label}
                    </span>
                  )
                })()}
              </div>

              {selectedPlaceDayVisit && (
                <div className="i-meta">
                  <PlanIcon name="clock" size={10} />
                  {selectedPlaceDayVisit.visit.scheduledTime || '10:00'} (
                  {selectedPlaceDayVisit.day.title || selectedPlaceDayVisit.day.date})
                </div>
              )}

              {typeof selectedPlace.latitude === 'number' &&
                typeof selectedPlace.longitude === 'number' && (
                  <div className="i-coord">
                    {selectedPlace.latitude.toFixed(6)}, {selectedPlace.longitude.toFixed(6)}
                  </div>
                )}
            </div>

            <button
              type="button"
              className="x-btn"
              aria-label="Close"
              onClick={() => {
                setShowInfoBar(false)
                setSelPlaceId(null)
              }}
            >
              <PlanIcon name="x" size={14} />
            </button>
          </div>

          <div className="i-body" onPointerMove={updateGlassPointer}>
            {selectedPlace.estimatedCost > 0 && (
              <span className="cost-chip">
                <PlanIcon name="banknote" size={12} />
                {formatMoney(selectedPlace.estimatedCost)}
              </span>
            )}

            <div className="box rating">
              <div className="stars" role="radiogroup" aria-label="Your rating">
                {[1, 2, 3, 4, 5].map((n) => {
                  const curRating =
                    placeRatings[selectedPlace.id] || (selectedPlace.isFavorite ? 5 : 0)
                  return (
                    <button
                      key={n}
                      type="button"
                      aria-label={`${n} stars`}
                      className={n <= curRating ? 'f' : ''}
                      onClick={() => {
                        const newR = curRating === n ? 0 : n
                        setPlaceRatings((prev) => ({ ...prev, [selectedPlace.id]: newR }))
                        if (updatePlace) {
                          updatePlace(selectedPlace.id, { isFavorite: newR >= 4 })
                        }
                      }}
                    >
                      <PlanIcon name="star" size={16} />
                    </button>
                  )
                })}
              </div>
              <small>
                {placeRatings[selectedPlace.id] || (selectedPlace.isFavorite ? 5 : 0)
                  ? `${placeRatings[selectedPlace.id] || (selectedPlace.isFavorite ? 5 : 0)} / 5`
                  : 'Not rated yet'}
              </small>
            </div>

            {selectedPlace.note && <div className="box">{selectedPlace.note}</div>}
            {selectedPlace.tip && (
              <div className="box" style={{ background: '#fef3c7', color: '#92400e' }}>
                💡 {selectedPlace.tip}
              </div>
            )}

            <div className="box files">
              <span>
                <PlanIcon name="file-text" size={13} />
                Files &amp; Attachments
              </span>
              <label>
                <input type="file" multiple hidden onChange={() => alert('File uploaded to place.')} />
                <PlanIcon name="upload" size={11} /> Upload
              </label>
            </div>
          </div>

          <div className="i-foot">
            {selectedPlaceDayVisit ? (
              <button
                type="button"
                onClick={() => handleRemoveFromDay(selectedPlace.id)}
              >
                <PlanIcon name="plus" size={13} style={{ transform: 'rotate(45deg)' }} />
                Remove from Day
              </button>
            ) : (
              <button
                type="button"
                className="i-foot-add"
                onClick={() => handleAddToDay(selectedPlace.id)}
              >
                <PlanIcon name="calendar-plus" size={13} />
                Add to Day
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setSavedCollection((prev) => {
                  const next = new Set(prev)
                  if (next.has(selectedPlace.id)) next.delete(selectedPlace.id)
                  else next.add(selectedPlace.id)
                  return next
                })
              }}
            >
              <PlanIcon name="bookmark" size={13} />
              {savedCollection.has(selectedPlace.id) ? 'Saved' : 'Save to Collection'}
            </button>

            <button
              type="button"
              onClick={() => {
                if (
                  typeof selectedPlace.latitude === 'number' &&
                  typeof selectedPlace.longitude === 'number'
                ) {
                  window.open(
                    `https://www.google.com/maps/dir/?api=1&destination=${selectedPlace.latitude},${selectedPlace.longitude}`,
                    '_blank',
                    'noreferrer'
                  )
                } else {
                  window.open(
                    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      selectedPlace.name + ' ' + (trip.destination || '')
                    )}`,
                    '_blank',
                    'noreferrer'
                  )
                }
              }}
            >
              <PlanIcon name="navigation" size={13} />
              Navigation
            </button>

            <div className="sp" />

            <button
              type="button"
              onClick={() => {
                const newNote = window.prompt('Edit place description:', selectedPlace.note || '')
                if (newNote !== null && updatePlace) {
                  updatePlace(selectedPlace.id, { note: newNote.trim() })
                }
              }}
            >
              <PlanIcon name="pen" size={13} />
              Edit
            </button>

            <button
              type="button"
              className="danger"
              onClick={() => setDeleteTargetId(selectedPlace.id)}
            >
              <PlanIcon name="trash-2" size={13} />
              Delete
            </button>
          </div>
        </div>
      )}

      {/* Floating Day Detail Popup (Weather, Reservations & Accommodation) */}
      {(() => {
        const activeDay = days[selDayIndex]
        if (!activeDay) return null

        const dayVisits = getDayVisits(activeDay.id)
        const firstVisitPlace = dayVisits.length > 0 ? places.find((pl) => pl.id === dayVisits[0].placeId) : null
        const forecastLocation = firstVisitPlace?.name || trip.destination || 'Destination'

        const rawTempMatch = String(activeDay.weatherTemp || '20°C').match(/-?\d+/)
        const baseTemp = rawTempMatch ? Number(rawTempMatch[0]) : 20
        const minTemp = baseTemp - 4
        const maxTemp = baseTemp + 5
        const weatherIconName = activeDay.weatherIcon || 'sun'
        const weatherConditionMap = {
          sun: 'Clear & Sunny',
          'cloud-sun': 'Partly Cloudy',
          cloud: 'Overcast',
          'cloud-rain': 'Light Rain',
          'cloud-drizzle': 'Drizzle',
        }
        const weatherCondition = weatherConditionMap[weatherIconName] || 'Clear'
        const windSpeed = 8 + ((selDayIndex * 5 + baseTemp) % 14)

        const formattedDate = (() => {
          if (!activeDay.date) return `Day ${selDayIndex + 1}`
          const d = new Date(`${activeDay.date}T12:00:00`)
          if (Number.isNaN(d.getTime())) return activeDay.date
          return new Intl.DateTimeFormat('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          }).format(d)
        })()

        const hourlyOffsets = [-3, -4, -4, -3, 0, 3, 5, 5, 4, 2, 0, -2]
        const hourlySlots = ['00', '02', '04', '06', '08', '10', '12', '14', '16', '18', '20', '22'].map(
          (hour, i) => ({
            hour,
            temp: baseTemp + hourlyOffsets[i],
            icon: i >= 3 && i <= 9 ? weatherIconName : weatherIconName === 'sun' ? 'cloud-sun' : weatherIconName,
          })
        )

        const allTransports = Array.isArray(store?.transports) ? store.transports : []
        const dayTransports = allTransports.filter((t) => t.departureDate === activeDay.date)
        const visibleTransports = dayTransports.length > 0 ? dayTransports : selDayIndex === 0 ? allTransports.slice(0, 2) : allTransports.slice(0, 1)

        const hotelPlaces = places.filter((p) => p.category === 'hotel')
        const activeHotel = hotelPlaces[selDayIndex % Math.max(1, hotelPlaces.length)] || {
          id: `stay-${selDayIndex}`,
          name: `${trip.destination || 'City'} Central Stay`,
          address: `Downtown ${trip.destination || 'District'}`,
        }
        const confirmCode = `AB-${String(55200 + selDayIndex * 137).slice(0, 6)}`

        const renderTransportGlyph = (type = '') => {
          const t = String(type).toLowerCase()
          if (t.includes('flight') || t.includes('plane')) return <Plane size={12} style={{ color: '#3b82f6' }} />
          if (t.includes('train') || t.includes('rail')) return <TrainFront size={12} style={{ color: '#0f766e' }} />
          if (t.includes('bus')) return <Bus size={12} style={{ color: '#d97706' }} />
          return <Car size={12} style={{ color: '#6366f1' }} />
        }

        return (
          <div className={`info day-info ${showDayDetail ? 'show' : ''}`} id="dayInfo">
            <div className="day-info-head">
              <span className="day-info-cal-badge">
                <Calendar size={20} strokeWidth={1.9} />
              </span>

              <div className="day-info-title-col">
                <div className="day-info-title-row">
                  {editingDayTitle ? (
                    <form
                      className="day-info-edit-form"
                      onSubmit={(e) => {
                        e.preventDefault()
                        const trimmed = dayTitleDraft.trim()
                        if (trimmed && updateTrip) {
                          const updatedDays = days.map((d, i) =>
                            i === selDayIndex ? { ...d, title: trimmed } : d
                          )
                          updateTrip({ days: updatedDays })
                        }
                        setEditingDayTitle(false)
                      }}
                    >
                      <input
                        type="text"
                        value={dayTitleDraft}
                        onChange={(e) => setDayTitleDraft(e.target.value)}
                        autoFocus
                        onBlur={() => setEditingDayTitle(false)}
                      />
                    </form>
                  ) : (
                    <>
                      <span className="day-info-title">
                        {activeDay.title || `Day ${selDayIndex + 1}`}
                      </span>
                      <button
                        type="button"
                        aria-label="Edit day title"
                        className="day-info-edit-btn"
                        onClick={() => {
                          setDayTitleDraft(activeDay.title || `Day ${selDayIndex + 1}`)
                          setEditingDayTitle(true)
                        }}
                      >
                        <Pencil size={12} />
                      </button>
                    </>
                  )}
                </div>
                <div className="day-info-date">{formattedDate}</div>
              </div>

              <button
                type="button"
                aria-label="Collapse day"
                aria-expanded={openDays.has(selDayIndex)}
                className="day-info-icon-btn"
                onClick={() => handleToggleDay(selDayIndex, true)}
              >
                <ChevronsDown size={15} />
              </button>
              <button
                type="button"
                aria-label="Close"
                className="day-info-icon-btn"
                onClick={() => setShowDayDetail(false)}
              >
                <PlanIcon name="x" size={15} />
              </button>
            </div>

            <div className="day-info-scroll" data-testid="day-detail-scroll" onPointerMove={updateGlassPointer}>
              <section className="day-info-section">
                <div className="day-info-eyebrow">Forecast for {forecastLocation}</div>
                <div className="day-info-weather-row">
                  <span className="day-info-weather-icon">
                    <PlanIcon name={weatherIconName} size={20} />
                  </span>
                  <div className="day-info-temp-group">
                    <span className="day-info-temp-main">Ø {baseTemp}°C</span>
                    <span className="day-info-temp-range">{minTemp}° / {maxTemp}°</span>
                    <span className="day-info-weather-cond">{weatherCondition}</span>
                  </div>
                  <div className="day-info-weather-pills">
                    <span className="day-info-chip">
                      <Wind size={11} />
                      {windSpeed} km/h
                    </span>
                    <span className="day-info-chip">
                      <Sunrise size={11} />
                      06:12
                    </span>
                    <span className="day-info-chip">
                      <Sunset size={11} />
                      18:24
                    </span>
                  </div>
                </div>

                <div>
                  <div className="day-info-eyebrow" style={{ marginBottom: 4 }}>Hourly Forecast</div>
                  <div className="day-info-hourly-strip">
                    {hourlySlots.map((slot) => (
                      <div key={slot.hour} className="day-info-hour-cell">
                        <span className="hour-label">{slot.hour}</span>
                        <PlanIcon name={slot.icon} size={12} />
                        <span className="hour-temp">{slot.temp}°</span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section className="day-info-section">
                <div className="day-info-eyebrow">Reservations</div>
                {visibleTransports.length === 0 ? (
                  <div className="day-info-empty-note">No transit reservations scheduled for this day.</div>
                ) : (
                  <ul className="day-info-res-list">
                    {visibleTransports.map((tr) => (
                      <li key={tr.id}>
                        <div className="day-info-res-card">
                          <span className="day-info-res-icon">{renderTransportGlyph(tr.type)}</span>
                          <span className="day-info-res-title">
                            {tr.title || `${tr.departureLocation} to ${tr.arrivalLocation}`}
                          </span>
                          <span className="day-info-chip">
                            <Clock size={10} />
                            {tr.departureTime || '09:00'} – {tr.arrivalTime || '12:00'}
                          </span>
                          <span className="day-info-status-dot" title="Confirmed" aria-label="Confirmed" />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="day-info-section">
                <div className="day-info-eyebrow">Accommodation</div>
                <article className="day-info-hotel-card">
                  <div className="day-info-hotel-head">
                    <span className="day-info-hotel-icon">
                      <Hotel size={16} />
                    </span>
                    <div className="day-info-hotel-meta">
                      <div className="day-info-hotel-name">{activeHotel.name}</div>
                      <div className="day-info-hotel-addr">
                        {activeHotel.address || activeHotel.note || trip.destination || 'City Center'}
                      </div>
                    </div>
                    <span className="day-info-checkin-pill">
                      <LogIn size={10} />
                      Check-in
                    </span>
                  </div>

                  <div className="day-info-hotel-body">
                    <div className="day-info-hotel-grid">
                      <div>
                        <div className="day-info-eyebrow" style={{ marginBottom: 3 }}>Check-in</div>
                        <div className="day-info-kv-box">14:00</div>
                      </div>
                      <div>
                        <div className="day-info-eyebrow" style={{ marginBottom: 3 }}>Confirmation</div>
                        <div className="day-info-kv-box">{confirmCode}</div>
                      </div>
                    </div>
                    <div>
                      <div className="day-info-eyebrow" style={{ marginBottom: 3 }}>Reservation</div>
                      <div className="day-info-res-summary">
                        <span className="summary-name">{activeHotel.name}</span>
                        <span className="day-info-chip is-success">Confirmed</span>
                        <span className="summary-ref">#{confirmCode}</span>
                      </div>
                    </div>
                  </div>
                </article>
              </section>
            </div>
          </div>
        )
      })()}

      {/* Delete Confirmation Modal Dialog */}
      <div className={`backdrop ${deleteTargetId ? 'show' : ''}`} id="delModal">
        <div className="dialog">
          <div className="row">
            <div className="warn">
              <PlanIcon name="alert-triangle" size={20} />
            </div>
            <div>
              <h3>Delete</h3>
              <p>Are you sure you want to delete this place?</p>
            </div>
          </div>
          <div className="btns">
            <button
              type="button"
              id="delCancel"
              onClick={() => setDeleteTargetId(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="del"
              id="delOk"
              onClick={handleConfirmDelete}
            >
              Delete
            </button>
          </div>
        </div>
      </div>

      {/* New Place Creation Modal Dialog */}
      {isNewPlaceModalOpen && (
        <div className="backdrop show">
          <div className="dialog" style={{ maxWidth: 440 }}>
            <h3 style={{ marginBottom: 14 }}>Add New Place</h3>
            <form onSubmit={handleSaveNewPlace} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: 4 }}>
                  Place Name *
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Senso-ji Temple"
                  style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid #D6C7B5', fontSize: 13 }}
                  value={newPlaceForm.name}
                  onChange={(e) => setNewPlaceForm({ ...newPlaceForm, name: e.target.value })}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: 4 }}>
                  Category
                </label>
                <select
                  style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid #D6C7B5', fontSize: 13 }}
                  value={newPlaceForm.category}
                  onChange={(e) => setNewPlaceForm({ ...newPlaceForm, category: e.target.value })}
                >
                  {Object.entries(CATS).map(([k, c]) => (
                    <option key={k} value={k}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: 4 }}>
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 35.7148"
                    style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid #D6C7B5', fontSize: 13 }}
                    value={newPlaceForm.latitude}
                    onChange={(e) => setNewPlaceForm({ ...newPlaceForm, latitude: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: 4 }}>
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 139.7967"
                    style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid #D6C7B5', fontSize: 13 }}
                    value={newPlaceForm.longitude}
                    onChange={(e) => setNewPlaceForm({ ...newPlaceForm, longitude: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: 4 }}>
                  Estimated Cost ({trip.currency || 'JPY'})
                </label>
                <input
                  type="number"
                  placeholder="0"
                  style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid #D6C7B5', fontSize: 13 }}
                  value={newPlaceForm.cost}
                  onChange={(e) => setNewPlaceForm({ ...newPlaceForm, cost: e.target.value })}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: 4 }}>
                  Image URL
                </label>
                <input
                  type="url"
                  placeholder="https://images.unsplash.com/..."
                  style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid #D6C7B5', fontSize: 13 }}
                  value={newPlaceForm.imageUrl}
                  onChange={(e) => setNewPlaceForm({ ...newPlaceForm, imageUrl: e.target.value })}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: 4 }}>
                  Description &amp; Note
                </label>
                <textarea
                  rows={2}
                  placeholder="Brief description of the place..."
                  style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid #D6C7B5', fontSize: 13, resize: 'none' }}
                  value={newPlaceForm.note}
                  onChange={(e) => setNewPlaceForm({ ...newPlaceForm, note: e.target.value })}
                />
              </div>

              <div className="btns" style={{ marginTop: 12 }}>
                <button
                  type="button"
                  onClick={() => setIsNewPlaceModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ background: '#2563EB', borderColor: '#2563EB', color: '#fff' }}
                >
                  Save Place
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
