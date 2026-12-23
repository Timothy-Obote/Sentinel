import Ajv, { type ErrorObject } from 'ajv'
import assessmentSchema from './assessment.schema.json'
import findingSchema from '../findings/finding.schema.json'
import type { SecurityFinding } from '../findings/types'

export type ExecutionMode = 'live' | 'simulation'
export type AssessmentStatus = 'succeeded' | 'failed'

export interface AssessmentError {
  code: string
  message: string
  kind?: string
  http_status?: number
  retryable?: boolean
}

export interface AssessmentResponse {
  assessment_id: string
  status: AssessmentStatus
  findings: SecurityFinding[]
  missingEvidence: string[]
  limitations: string[]
  execution_mode: ExecutionMode
  simulated: boolean
  recommendations?: string[]
  error?: AssessmentError
  run_id?: string
  produced_at?: string
}

export type AssessmentValidationResult =
  | { valid: true; assessment: AssessmentResponse }
  | { valid: false; errors: string[] }

const ajv = new Ajv({ allErrors: true, strict: false })
ajv.addSchema(findingSchema)
const validateAssessment = ajv.compile<AssessmentResponse>(assessmentSchema)

function formatErrors(errors: Array<ErrorObject> | null | undefined): string[] {
  if (!errors?.length) return ['Assessment response does not match the shared schema.']

  return errors.map((error) => {
    const path = error.instancePath || '/'
    return `${path} ${error.message ?? 'is invalid'}`
  })
}

export function validateAssessmentResponse(
  value: unknown,
): AssessmentValidationResult {
  if (validateAssessment(value)) {
    return { valid: true, assessment: value }
  }

  return { valid: false, errors: formatErrors(validateAssessment.errors) }
}

export function isAssessmentResponse(value: unknown): value is AssessmentResponse {
  return validateAssessmentResponse(value).valid
}

export function createAssessmentId(prefix = 'assessment'): string {
  const random =
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  return `${prefix}-${random}`
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function stringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined
  return value.every((item) => typeof item === 'string') ? (value as string[]) : undefined
}

export function uniqueStrings(values: Iterable<string>): string[] {
  return [...new Set(values)]
}