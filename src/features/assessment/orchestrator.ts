import {
  validateAssessmentResponse,
  createAssessmentId,
  type AssessmentError,
  type AssessmentResponse,
  type ExecutionMode,
} from './contract'
import {
  runSimulatedSpecialist,
  SimulatedSpecialistFailure,
  type SimulatedSpecialistInput,
} from './fixtures'
import {
  LiveModeNotConfiguredError,
  LiveProviderError,
  SpecialistResponseError,
  loadProviderConfig,
  runLiveCoordinator,
  type ProviderConfig,
} from './live-provider'
import {
  redactSecrets,
} from './provider-errors'
import {
  applyActivityEvent,
  createInitialActivities,
  type ActivityState,
  type OrchestrationAgent,
  type OrchestrationEvent,
} from './events'

export type SpecialistRunner = (
  input: SimulatedSpecialistInput & { executionMode: ExecutionMode },
) => Promise<AssessmentResponse>

export interface RunAssessmentOptions {
  mode: ExecutionMode
  request: string
  onEvent?: (event: OrchestrationEvent) => void
  deps?: {
    now?: () => Date
    createRunId?: () => string
    specialist?: SpecialistRunner
    providerConfig?: ProviderConfig | null
    fetchImpl?: typeof fetch
    failSpecialist?: boolean
  }
}

export class InvalidExecutionModeError extends Error {
  constructor(mode: unknown) {
    super(`Unsupported execution mode: ${String(mode)}. Expected "live" or "simulation".`)
    this.name = 'InvalidExecutionModeError'
  }
}

interface ErrorDetails {
  code: string
  message: string
  kind?: string
  http_status?: number
  retryable?: boolean
}

export interface AssessmentRunResult {
  response: AssessmentResponse
  events: OrchestrationEvent[]
  activities: ActivityState[]
  run_id: string
}

const SIMULATION_LIMITATIONS = [
  'This response was produced by deterministic Sentinel simulation fixtures.',
  'No live model request, live-system check, or external API call was made.',
]

const LIVE_FAILURE_LIMITATIONS = [
  'Live execution failed and no simulation fallback was used.',
  'No live-system checks were completed for this run.',
]

export async function runSentinelAssessment(
  options: RunAssessmentOptions,
): Promise<AssessmentRunResult> {
  const { mode, request } = options

  if (mode !== 'live' && mode !== 'simulation') {
    throw new InvalidExecutionModeError(mode)
  }

  if (typeof request !== 'string' || request.trim().length === 0) {
    throw new Error('Assessment request cannot be empty.')
  }

  if (!isSecurityConfigExcerpt(request)) {
    throw new Error(
      'Assessment request does not appear to contain a security configuration excerpt.',
    )
  }

  const now = options.deps?.now ?? (() => new Date())
  const runId = options.deps?.createRunId?.() ?? createAssessmentId('run')
  const events: OrchestrationEvent[] = []
  let sequence = 0
  const activities = createInitialActivities(mode)

  const apply = (event: OrchestrationEvent) => {
    const index = activities.findIndex((activity) => activity.id === activityIdFor(event.agent))
    if (index >= 0) activities[index] = applyActivityEvent([activities[index]], event)[0]
  }

  const emit = (
    agent: OrchestrationAgent,
    event_type: OrchestrationEvent['event_type'],
    status: ActivityState['status'],
    detail?: string,
  ) => {
    sequence += 1
    const event: OrchestrationEvent = {
      event_id: `evt-${runId}-${sequence}`,
      run_id: runId,
      sequence,
      agent,
      event_type,
      status,
      execution_mode: mode,
      simulated: mode === 'simulation',
      timestamp: now().toISOString(),
      detail,
    }
    events.push(event)
    apply(event)
    options.onEvent?.(event)
  }

  const baseError = (
    code: string,
    message: string,
    extra: Omit<ErrorDetails, 'code' | 'message'> = {},
  ): ErrorDetails => ({ code, message, ...extra })

  const fail = (
    error: ErrorDetails,
    failedAgent: OrchestrationAgent = 'sentinel_coordinator',
  ): AssessmentRunResult => {
    emit(failedAgent, 'failed', 'failed', error.message)
    if (failedAgent !== 'sentinel_coordinator') {
      emit('sentinel_coordinator', 'failed', 'failed', error.message)
    }

    const response = buildFailedResponse(runId, mode, error)
    return { response, events, activities, run_id: runId }
  }

  emit('sentinel_coordinator', 'started', 'running',
    mode === 'simulation'
      ? 'Simulation mode: the coordinator will delegate to the deterministic specialist fixture.'
      : 'Live mode: the coordinator will use the configured provider and actual agents.')

  if (mode === 'simulation') {
    return runSimulation({ options, runId, emit, apply, activities, events, fail, baseError })
  }

  return runLive({ options, runId, emit, apply, activities, events, fail, baseError })
}

function activityIdFor(agent: OrchestrationAgent): string {
  switch (agent) {
    case 'sentinel_coordinator':
      return 'sentinel-coordinator'
    case 'configuration_assessment_specialist':
      return 'configuration-assessment-specialist'
    case 'sentinel_verify':
      return 'sentinel-verify'
  }
}

interface RunContext {
  options: RunAssessmentOptions
  runId: string
  emit: (
    agent: OrchestrationAgent,
    event_type: OrchestrationEvent['event_type'],
    status: ActivityState['status'],
    detail?: string,
  ) => void
  apply: (event: OrchestrationEvent) => void
  activities: ActivityState[]
  events: OrchestrationEvent[]
  fail: (error: ErrorDetails, failedAgent?: OrchestrationAgent) => AssessmentRunResult
  baseError: (code: string, message: string, extra?: Omit<ErrorDetails, 'code' | 'message'>) => ErrorDetails
}

async function runSimulation(context: RunContext): Promise<AssessmentRunResult> {
  const { options, runId, emit, fail, activities, events } = context
  const specialist = options.deps?.specialist ?? createDefaultSimulationSpecialist()

  emit('sentinel_coordinator', 'delegating', 'running',
    'Coordinator accepted the request and is delegating to Configuration Assessment Specialist.')

  emit('configuration_assessment_specialist', 'started', 'running',
    'Specialist is running its deterministic fixture response.')

  let specialistResponse: AssessmentResponse
  try {
    specialistResponse = await specialist({
      request: options.request,
      runId,
      executionMode: 'simulation',
      forceFailure: options.deps?.failSpecialist ?? false,
    })
  } catch (error) {
    if (error instanceof SimulatedSpecialistFailure) {
      return fail(
        context.baseError(
          'SPECIALIST_EXECUTION_FAILED',
          'The simulated specialist execution failed. No live fallback was used.',
        ),
        'configuration_assessment_specialist',
      )
    }

    return fail(
      context.baseError(
        'SPECIALIST_EXECUTION_FAILED',
        redactSecrets(error instanceof Error ? error.message : 'Unknown specialist execution error.'),
      ),
      'configuration_assessment_specialist',
    )
  }

  const specialistValidation = validateAssessmentResponse(specialistResponse)
  if (!specialistValidation.valid) {
    return fail(
      context.baseError(
        'SPECIALIST_RESPONSE_INVALID',
        `The specialist response did not match the shared assessment contract: ${specialistValidation.errors[0]}`,
      ),
      'configuration_assessment_specialist',
    )
  }

  const modeError = modeContractError(specialistResponse, 'simulation')
  if (modeError) {
    return fail(context.baseError('MODE_CONTRACT_MISMATCH', modeError))
  }

  const validated = specialistValidation.assessment
  emit('configuration_assessment_specialist', 'completed', 'completed',
    'Specialist response collected and validated against the shared assessment schema.')

  const finalResponse = buildFinalResponse(validated, runId, 'simulation', context.options.deps?.now?.() ?? new Date())
  const finalValidation = validateAssessmentResponse(finalResponse)
  if (!finalValidation.valid) {
    return fail(
      context.baseError(
        'ASSESSMENT_CONTRACT_INVALID',
        `The final assessment response is invalid: ${finalValidation.errors[0]}`,
      ),
    )
  }

  emit('sentinel_coordinator', 'validated', 'completed',
    'Coordinator validated the complete assessment response.')
  emit('sentinel_coordinator', 'completed', 'completed',
    'Simulation assessment completed with structured findings.')

  return {
    response: finalValidation.assessment,
    events,
    activities,
    run_id: runId,
  }
}

async function runLive(context: RunContext): Promise<AssessmentRunResult> {
  const { options, runId, emit, fail, activities, events } = context
  const config =
    options.deps?.providerConfig !== undefined
      ? options.deps.providerConfig
      : loadProviderConfig()

  if (!config) {
    return fail(
      context.baseError(
        'LIVE_MODE_NOT_CONFIGURED',
        'Live mode requires a configured AI provider key, router, and model in AI model settings.',
        { retryable: false },
      ),
    )
  }

  emit('sentinel_coordinator', 'delegating', 'running',
    'Coordinator is invoking the live coordinator and delegating to the live specialist.')

  emit('configuration_assessment_specialist', 'started', 'running',
    'Specialist is running against the configured live provider.')

  try {
    const result = await runLiveCoordinator(config, options.request, options.deps?.fetchImpl)
    const finalResponse = buildFinalResponse(
      result.response,
      runId,
      'live',
      options.deps?.now?.() ?? new Date(),
    )
    const validation = validateAssessmentResponse(finalResponse)
    if (!validation.valid) {
      return fail(
        context.baseError(
          'LIVE_COORDINATOR_RESPONSE_INVALID',
          `The live coordinator response did not match the shared assessment contract: ${validation.errors[0]}`,
        ),
      )
    }

    emit('configuration_assessment_specialist', 'completed', 'completed',
      'Live specialist response collected and validated.')
    emit('sentinel_coordinator', 'validated', 'completed',
      'Coordinator validated the complete live assessment response.')
    emit('sentinel_coordinator', 'completed', 'completed',
      'Live assessment completed with structured findings.')

    return {
      response: validation.assessment,
      events,
      activities,
      run_id: runId,
    }
  } catch (error) {
    if (error instanceof LiveProviderError) {
      const failure = error.failure
      return fail(
        context.baseError(
          `LIVE_PROVIDER_${failure.kind.toUpperCase()}`,
          failure.userMessage,
          {
            kind: failure.kind,
            http_status: failure.httpStatus,
            retryable: failure.retryable,
          },
        ),
      )
    }

    if (error instanceof LiveModeNotConfiguredError) {
      return fail(
        context.baseError(
          'LIVE_MODE_NOT_CONFIGURED',
          error.message,
          { retryable: false },
        ),
      )
    }

    if (error instanceof SpecialistResponseError) {
      return fail(
        context.baseError(
          'LIVE_SPECIALIST_RESPONSE_INVALID',
          `The live specialist response was invalid: ${error.validationErrors[0] ?? error.message}`,
        ),
      )
    }

    return fail(
      context.baseError(
        'LIVE_EXECUTION_FAILED',
        redactSecrets(error instanceof Error ? error.message : 'Unknown live execution error.'),
      ),
    )
  }
}

function createDefaultSimulationSpecialist(): SpecialistRunner {
  return async (input) => {
    const specialistInput: SimulatedSpecialistInput = {
      request: input.request,
      runId: input.runId,
      executionMode: 'simulation',
      forceFailure: input.forceFailure,
    }
    return runSimulatedSpecialist(specialistInput)
  }
}

function isSecurityConfigExcerpt(request: string): boolean {
  const securityKeywords =
    /\b(audit|logging|mfa|tls|ssl|admin|firewall|encryption|cors|csp|auth|token|secret|permission|role|policy|header)\b/i
  const configToken = /"?[\w.-]+"?\s*[=:]\s*\S+/
  const normalized = request.replace(/_/g, ' ')
  return securityKeywords.test(normalized) && configToken.test(request)
}

function modeContractError(response: AssessmentResponse, mode: ExecutionMode): string | null {
  if (response.execution_mode !== mode) {
    return `Execution mode mismatch: expected "${mode}" but received "${response.execution_mode}".`
  }
  const expectedSimulated = mode === 'simulation'
  if (response.simulated !== expectedSimulated) {
    return `Simulated flag mismatch: expected ${expectedSimulated} but received ${response.simulated}.`
  }
  return null
}

function buildFinalResponse(
  response: AssessmentResponse,
  runId: string,
  mode: ExecutionMode,
  timestamp: Date,
): AssessmentResponse {
  return {
    ...response,
    assessment_id: runId,
    execution_mode: mode,
    simulated: mode === 'simulation',
    run_id: runId,
    produced_at: timestamp.toISOString(),
  }
}

function buildFailedResponse(
  runId: string,
  mode: ExecutionMode,
  error: ErrorDetails,
): AssessmentResponse {
  const limitations =
    mode === 'simulation'
      ? [...SIMULATION_LIMITATIONS, 'No live fallback was attempted after a simulation failure.']
      : [...LIVE_FAILURE_LIMITATIONS]

  const assessmentError: AssessmentError = { code: error.code, message: error.message }
  if (error.kind !== undefined) assessmentError.kind = error.kind
  if (error.http_status !== undefined) assessmentError.http_status = error.http_status
  if (error.retryable !== undefined) assessmentError.retryable = error.retryable

  return {
    assessment_id: runId,
    status: 'failed',
    findings: [],
    missingEvidence: [
      'A successful execution and the evidence needed to produce validated findings.',
    ],
    limitations,
    execution_mode: mode,
    simulated: mode === 'simulation',
    error: assessmentError,
    run_id: runId,
    produced_at: new Date().toISOString(),
  }
}