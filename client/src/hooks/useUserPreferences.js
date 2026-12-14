import { useEffect, useState } from 'react'

// Mirrors the server defaults in server/src/models/preferenceModel.js.
export const defaultUserPreferences = Object.freeze({
  theme: 'dark',
  language: 'english',
  pageSize: 'a4',
  autoSave: true,
  writingTips: true,
})

// Loads wait for the latest save so a page opened right after a change never reads stale values.
let latestSave = Promise.resolve()

export const saveUserPreferences = (token, preferences, { signal } = {}) => {
  const request = fetch('/onyx/api/v1/users/preferences', {
    method: 'PUT',
    keepalive: true,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(preferences),
    signal,
  }).then(async (response) => {
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.message || 'Unable to save preferences right now.')
    return data
  })
  latestSave = request.catch(() => {})
  return request
}

export const useUserPreferences = (token) => {
  const [state, setState] = useState({ preferences: defaultUserPreferences, isLoaded: false })

  useEffect(() => {
    if (!token) return undefined
    const controller = new AbortController()

    const loadPreferences = async () => {
      try {
        await latestSave
        const response = await fetch('/onyx/api/v1/users/preferences', {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok || !data.preferences || typeof data.preferences !== 'object') {
          throw new Error(data.message || 'Unable to load preferences.')
        }
        setState({ preferences: { ...defaultUserPreferences, ...data.preferences }, isLoaded: true })
      } catch (error) {
        if (error.name === 'AbortError') return
        // Fall back to server defaults so the editor keeps working offline.
        setState({ preferences: defaultUserPreferences, isLoaded: true })
      }
    }

    loadPreferences()
    return () => controller.abort()
  }, [token])

  return state
}
