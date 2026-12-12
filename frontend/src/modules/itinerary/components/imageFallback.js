export const DEFAULT_TRIP_IMAGE = '/images/city-tokyo.jpg'

export function handleTripImageError(event) {
  const image = event.currentTarget
  if (image.dataset.fallbackApplied === 'true') return

  image.dataset.fallbackApplied = 'true'
  image.src = DEFAULT_TRIP_IMAGE
}
