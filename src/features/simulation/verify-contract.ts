import Ajv from 'ajv'
import verifySchema from './verify-response.schema.json'
import findingSchema from '../findings/finding.schema.json'
import type { SecurityFinding } from '../findings/types'

export type VerifyStatus = 'succeeded' | 'failed'

export interface VerifyError {
  code: string
  message: string
}

export interface VerifyResponse {
  assessment_id: string
  status: VerifyStatus
  findings: SecurityFinding[]
  missingEvidence: string[]
  limitations: string[]
  execution_mode: 'simulation'
  simulated: true
  verifier: 'sentinel-verify-simulation'
  simulation_notice: string
  recommendations?: string[]
  error?: VerifyError
  run_id?: string
  produced_at?: string
}

export type VerifyValidationResult =
  | { valid: true; response: VerifyResponse }
  | { valid: false; errors: string[] }

const ajv = new Ajv({ allErrors: true, strict: false })
ajv.addSchema(findingSchema)
const verifyValidator = ajv.compile<VerifyResponse>(verifySchema)

export function validateVerifyResponse(value: unknown): VerifyValidationResult {
  if (verifyValidator(value)) {
    return { valid: true, response: value as VerifyResponse }
  }

  const errors = (verifyValidator.errors ?? []).map((error) => {
    const path = error.instancePath || '/'
    return `${path} ${error.message ?? 'is invalid'}`
  })

  return {
    valid: false,
    errors: errors.length ? errors : ['Verify response does not match the shared schema.'],
  }
}

export interface VerifySubmission {
  assessment_id: string
  finding: SecurityFinding
  execution_mode: 'simulation'
  simulated: true
  note?: string
}

export function isVerifySubmission(value: unknown): value is VerifySubmission {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.assessment_id === 'string' &&
    candidate.assessment_id.length > 0 &&
    typeof candidate.finding === 'object' &&
    candidate.finding !== null &&
    !Array.isArray(candidate.finding) &&
    candidate.execution_mode === 'simulation' &&
    candidate.simulated === true
  )
}