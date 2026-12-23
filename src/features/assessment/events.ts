import type { ExecutionMode } from './contract'
import type { ActivityStatus } from '../activity-dashboard/types'

export type OrchestrationAgent =
  | 'sentinel_coordinator'
  | 'configuration_assessment_specialist'
  | 'sentinel_verify'

export interface OrchestrationEvent {
  event_id: string
  run_id: string
  sequence: number
  agent: OrchestrationAgent
  event_type: 'started' | 'running' | 'delegating' | 'completed' | 'failed' | 'validated'
  status: ActivityStatus
  execution_mode: ExecutionMode
  simulated: boolean
  timestamp: string
  detail?: string
}

export interface AssessmentRun {
  run_id: string
  execution_mode: ExecutionMode
  simulated: boolean
  events: OrchestrationEvent[]
  response: import('./contract').AssessmentResponse
}

export const ACTIVITY_ID_BY_AGENT: Record<OrchestrationAgent, string> = {
  sentinel_coordinator: 'sentinel-coordinator',
  configuration_assessment_specialist: 'configuration-assessment-specialist',
  sentinel_verify: 'sentinel-verify',
}

export interface ActivityState {
  id: string
  agentName: string
  description: string
  status: ActivityStatus
  executionMode?: ExecutionMode
  simulated?: boolean
  detail?: string
  updatedAt?: string
}

export function applyActivityEvent(
  activities: ActivityState[],
  event: OrchestrationEvent,
): ActivityState[] {
  const id = ACTIVITY_ID_BY_AGENT[event.agent]

  return activities.map((activity) => {
    if (activity.id !== id) return activity

    const terminal = activity.status === 'completed' || activity.status === 'failed'
    const regression = terminal && event.status !== 'failed'
    if (regression) return activity

    return {
      ...activity,
      status: event.status,
      executionMode: event.execution_mode,
      simulated: event.simulated,
      detail: event.detail ?? activity.detail,
      updatedAt: event.timestamp,
    }
  })
}

export function createInitialActivities(
  executionMode: ExecutionMode,
  now: Date = new Date(),
): ActivityState[] {
  const simulated = executionMode === 'simulation'
  const timestamp = now.toISOString()

  return [
    {
      id: ACTIVITY_ID_BY_AGENT.sentinel_coordinator,
      agentName: 'Sentinel Coordinator',
      description: simulated
        ? 'Orchestrating the simulation assessment and delegating to the specialist.'
        : 'Orchestrating the live assessment and delegating to the specialist.',
      status: 'pending',
      executionMode,
      simulated,
      updatedAt: timestamp,
    },
    {
      id: ACTIVITY_ID_BY_AGENT.configuration_assessment_specialist,
      agentName: 'Configuration Assessment Specialist',
      description: simulated
        ? 'Running the deterministic specialist fixture.'
        : 'Running the live specialist model.',
      status: 'pending',
      executionMode,
      simulated,
      updatedAt: timestamp,
    },
    {
      id: ACTIVITY_ID_BY_AGENT.sentinel_verify,
      agentName: 'Sentinel Verify',
      description: simulated
        ? 'Awaiting an explicit simulated verification request.'
        : 'Awaiting a live verification request.',
      status: 'pending',
      executionMode,
      simulated,
      updatedAt: timestamp,
    },
  ]
}