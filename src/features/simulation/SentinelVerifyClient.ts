import type { SecurityFinding } from '../findings/types'
import {
  validateVerifyResponse,
  type VerifyResponse,
} from './verify-contract'
import { redactSecrets } from '../assessment/provider-errors'

export const DEFAULT_VERIFY_URL = 'http://127.0.0.1:5174'

export interface VerifySubmission {
  assessment_id: string
  finding: SecurityFinding
  execution_mode: 'simulation'
  simulated: true
}

export interface SubmitToVerifyOptions {
  verifyUrl?: string
  fetchImpl?: typeof fetch
  timeoutMs?: number
}

export class VerifyExchangeError extends Error {
  readonly kind: 'network' | 'timeout' | 'http' | 'invalid_response' | 'invalid_submission'
  readonly httpStatus?: number

  constructor(
    kind: VerifyExchangeError['kind'],
    message: string,
    httpStatus?: number,
  ) {
    super(message)
    this.name = 'VerifyExchangeError'
    this.kind = kind
    this.httpStatus = httpStatus
  }
}

export function isVerifyExchangeError(value: unknown): value is VerifyExchangeError {
  return value instanceof VerifyExchangeError
}

export async function submitSimulatedFindingToVerify(
  input: { assessmentId: string; finding: SecurityFinding },
  options: SubmitToVerifyOptions = {},
): Promise<VerifyResponse> {
  const {
    verifyUrl = DEFAULT_VERIFY_URL,
    fetchImpl = fetch,
    timeoutMs = 30_000,
  } = options

  if (!input.assessmentId || input.assessmentId.trim().length === 0) {
    throw new VerifyExchangeError(
      'invalid_submission',
      'Cannot submit an assessment without an assessment_id.',
    )
  }

  const submission: VerifySubmission = {
    assessment_id: input.assessmentId,
    finding: input.finding,
    execution_mode: 'simulation',
    simulated: true,
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  let response: Response
  try {
    response = await fetchImpl(`${verifyUrl.replace(/\/+$/, '')}/api/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ submission }),
      signal: controller.signal,
      mode: 'cors',
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
    })
  } catch {
    clearTimeout(timer)
    if (controller.signal.aborted) {
      throw new VerifyExchangeError(
        'timeout',
        'The Sentinel Verify simulated exchange timed out. Check that the Verify fixture is running and try again.',
      )
    }
    throw new VerifyExchangeError(
      'network',
      'Could not reach the Sentinel Verify simulated exchange. Check that the Verify fixture is running and that its CORS policy allows this origin.',
    )
  }

  if (!response.ok) {
    const body = redactSecrets(await response.text().catch(() => ''))
    clearTimeout(timer)
    throw new VerifyExchangeError(
      'http',
      `Sentinel Verify returned HTTP ${response.status}. ${body ? `Details: ${body}` : ''}`.trim(),
      response.status,
    )
  }

  clearTimeout(timer)

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new VerifyExchangeError(
      'invalid_response',
      'Sentinel Verify returned a response that was not valid JSON.',
    )
  }

  const validation = validateVerifyResponse(payload)
  if (!validation.valid) {
    throw new VerifyExchangeError(
      'invalid_response',
      `Sentinel Verify returned an invalid simulated response: ${validation.errors[0]}`,
    )
  }

  return validation.response
}