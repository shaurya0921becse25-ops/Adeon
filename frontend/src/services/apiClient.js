const API_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD ? '' : 'http://localhost:3001')

export async function apiRequest(path, { method = 'GET', body, timeoutMs = 2500 } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const token =
      typeof localStorage !== 'undefined' ? localStorage.getItem('abeon_access_token') : null

    const headers = { 'Content-Type': 'application/json' }
    if (token) headers.Authorization = `Bearer ${token}`

    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })

    const data = await res.json().catch(() => null)
    return {
      ok: res.ok,
      status: res.status,
      data,
      error: res.ok ? null : data?.error || data?.message || `Request failed (${res.status})`,
    }
  } catch (err) {
    const timedOut = err?.name === 'AbortError'
    return {
      ok: false,
      status: 0,
      data: null,
      offline: !timedOut,
      timedOut,
      error: timedOut ? 'Request timed out' : 'Network unavailable',
    }
  } finally {
    clearTimeout(timer)
  }
}

export function syncTripToDatabase(id, store) {
  if (!id || !store) return
  apiRequest(`/api/trips/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: store,
  }).catch(() => {})
}

export function deleteTripFromDatabase(id) {
  if (!id) return
  apiRequest(`/api/trips/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  }).catch(() => {})
}

export function syncBookingToDatabase(booking) {
  if (!booking?.id || !booking?.serviceId) return
  apiRequest('/api/bookings', {
    method: 'POST',
    body: booking,
  }).catch(() => {})
}

export function updateBookingStatusInDatabase(id, status) {
  if (!id || !status) return
  apiRequest(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { status },
  }).catch(() => {})
}

export function syncCommunityPostToDatabase(post) {
  if (!post?.id || !post?.title) return
  apiRequest('/api/community/posts', {
    method: 'POST',
    body: post,
  }).catch(() => {})
}

export function voteHelpfulPostInDatabase(id, delta) {
  if (!id) return
  apiRequest(`/api/community/posts/${encodeURIComponent(id)}/helpful`, {
    method: 'POST',
    body: { delta },
  }).catch(() => {})
}
