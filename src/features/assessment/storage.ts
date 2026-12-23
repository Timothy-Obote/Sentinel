import type { AssessmentResponse } from '../assessment/contract'

const STORAGE_KEY = 'sentinel:last-assessment:v1'

export interface PersistedAssessment {
  persisted_at: string
  result: AssessmentResponse
}

export function persistAssessmentResult(result: AssessmentResponse): void {
  if (typeof localStorage === 'undefined') return

  try {
    const payload: PersistedAssessment = {
      persisted_at: new Date().toISOString(),
      result,
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // Persistence is best-effort; the current run remains available in memory.
  }
}

export function loadPersistedAssessment(): PersistedAssessment | null {
  if (typeof localStorage === 'undefined') return null

  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null

    const parsed = JSON.parse(raw) as Partial<PersistedAssessment>
    if (!parsed.result) return null
    return parsed as PersistedAssessment
  } catch {
    return null
  }
}

export function clearPersistedAssessment(): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore unavailable storage.
  }
}