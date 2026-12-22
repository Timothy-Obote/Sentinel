import { describe, expect, it } from 'vitest'
import { validateFinding } from './validation'

const validFinding = {
  findingId: 'finding-001',
  category: 'configuration',
  severity: 'medium',
  title: 'Review the configuration setting',
  description: 'The supplied setting needs additional review.',
  evidenceReferences: [
    {
      referenceId: 'config-section-4',
      description: 'Points to the relevant user-provided configuration section.',
    },
  ],
  verificationStatus: 'unverified',
}


describe('validateFinding', () => {
  it('accepts a valid finding without optional limitations', () => {
    expect(validateFinding(validFinding)).toEqual({
      valid: true,
      finding: validFinding,
    })
  })

  it('accepts a valid finding with optional limitations', () => {
    const result = validateFinding({
      ...validFinding,
      limitations: ['Only the supplied example was reviewed.'],
    })

    expect(result.valid).toBe(true)
  })

  it('rejects a finding with a missing required property', () => {
    const missingTitle = Object.fromEntries(
      Object.entries(validFinding).filter(([key]) => key !== 'title'),
    )
    const result = validateFinding(missingTitle)

    expect(result.valid).toBe(false)
    if (!result.valid) {
      expect(result.errors[0]).toContain("must have required property 'title'")
    }
  })

  it('rejects a value outside an allowed category', () => {
    const result = validateFinding({ ...validFinding, category: 'unknown' })

    expect(result.valid).toBe(false)
    if (!result.valid) {
      expect(result.errors[0]).toContain('must be equal to one of the allowed values')
    }
  })

  it('rejects malformed nested evidence references', () => {
    const result = validateFinding({
      ...validFinding,
      evidenceReferences: [{ referenceId: 'config-section-4' }],
    })

    expect(result.valid).toBe(false)
    if (!result.valid) {
      expect(result.errors[0]).toContain('/evidenceReferences/0')
      expect(result.errors[0]).toContain("must have required property 'description'")
    }
  })

  it('accepts the audit-logging category', () => {
    const result = validateFinding({
      ...validFinding,
      category: 'audit-logging',
    })

    expect(result.valid).toBe(true)
  })
})
