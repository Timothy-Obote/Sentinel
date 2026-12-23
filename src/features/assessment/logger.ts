import type { AssessmentResponse } from './contract'

export function logAssessmentRun(result: AssessmentResponse): void {
  const tag = result.execution_mode === 'simulation' ? 'sentinel:simulation' : 'sentinel:live'
  const status = result.status ?? 'unknown'

  console.info(`[${tag}] assessment ${result.assessment_id} status=${status}`, {
    execution_mode: result.execution_mode,
    simulated: result.simulated,
    run_id: result.run_id,
    findings: result.findings.length,
    missing_evidence: result.missingEvidence.length,
    limitations: result.limitations.length,
    error: result.error
      ? { code: result.error.code, kind: result.error.kind, http_status: result.error.http_status }
      : undefined,
  })
}