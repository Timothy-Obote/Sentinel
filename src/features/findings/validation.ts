import Ajv from 'ajv'
import findingSchema from './finding.schema.json'
import type { SecurityFinding } from './types'

const ajv = new Ajv({ allErrors: true })
const validate = ajv.compile<SecurityFinding>(findingSchema)

export type FindingValidationResult =
  | { valid: true; finding: SecurityFinding }
  | { valid: false; errors: string[] }

export function validateFinding(value: unknown): FindingValidationResult {
  if (validate(value)) {
    return { valid: true, finding: value }
  }

  const errors = validate.errors?.map((error) => {
    const path = error.instancePath || '/'
    return `${path} ${error.message ?? 'is invalid'}`
  })

  return {
    valid: false,
    errors: errors?.length ? errors : ['Finding does not match the schema.'],
  }
}
