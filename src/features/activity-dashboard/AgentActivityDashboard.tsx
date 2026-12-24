import { useState } from 'react'
import AgentActivityCard from './AgentActivityCard'
import AssessmentPanel from '../assessment/AssessmentPanel'
import { runSentinelAssessment } from '../assessment/orchestrator'
import {
  applyActivityEvent,
  createInitialActivities,
  type ActivityState,
} from '../assessment/events'
import type { AssessmentResponse, ExecutionMode } from '../assessment/contract'
import {
  clearPersistedAssessment,
  loadPersistedAssessment,
  persistAssessmentResult,
  type PersistedAssessment,
} from '../assessment/storage'
import { logAssessmentRun } from '../assessment/logger'
import { submitSimulatedFindingToVerify } from '../simulation/SentinelVerifyClient'
import type { VerifyResponse } from '../simulation/verify-contract'

const ACTIVITY_STATUSES: Array<ActivityState['status']> = [
  'pending',
  'running',
  'completed',
  'failed',
]

function AgentActivityDashboard() {
  const [mode, setMode] = useState<ExecutionMode>('simulation')
  const [request, setRequest] = useState('')
  const [result, setResult] = useState<AssessmentResponse | null>(null)
  const [activities, setActivities] = useState<ActivityState[]>(() =>
    createInitialActivities('simulation'),
  )
  const [busy, setBusy] = useState(false)
  const [verifyBusy, setVerifyBusy] = useState(false)
  const [verifyResult, setVerifyResult] = useState<VerifyResponse | null>(null)
  const [verifyError, setVerifyError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [lastPersisted, setLastPersisted] = useState<PersistedAssessment | null>(() =>
    loadPersistedAssessment(),
  )

  async function handleRun() {
    if (busy) return

    if (request.trim().length === 0) {
      setError('Enter a configuration excerpt and review question before running an assessment.')
      return
    }

    setBusy(true)
    setError(null)
    setResult(null)
    setVerifyResult(null)
    setVerifyError(null)
    setActivities(createInitialActivities(mode))

    try {
      const outcome = await runSentinelAssessment({
        mode,
        request: request.trim(),
        onEvent: (event) => {
          setActivities((current) => applyActivityEvent(current, event))
        },
      })

      setResult(outcome.response)
      setActivities(outcome.activities)
      persistAssessmentResult(outcome.response)
      logAssessmentRun(outcome.response)
      setLastPersisted({
        persisted_at: new Date().toISOString(),
        result: outcome.response,
      })
    } catch (runError) {
      const message =
        runError instanceof Error ? runError.message : 'The assessment failed unexpectedly.'
      setError(message)
      setActivities((current) =>
        current.map((activity) =>
          activity.status === 'pending'
            ? {
                ...activity,
                status: 'failed' as const,
                detail: message,
                updatedAt: new Date().toISOString(),
              }
            : activity,
        ),
      )
    } finally {
      setBusy(false)
    }
  }

  async function handleVerify() {
    if (!result || result.status !== 'succeeded' || result.execution_mode !== 'simulation') {
      return
    }

    if (result.findings.length === 0) {
      setVerifyError('No finding available to submit. Run a simulation assessment that returns at least one finding first.')
      return
    }

    const finding = result.findings[0]
    setVerifyBusy(true)
    setVerifyError(null)
    setVerifyResult(null)
    setActivities((current) =>
      current.map((activity) =>
        activity.id === 'sentinel-verify'
          ? {
              ...activity,
              status: 'running' as const,
              detail: 'Submitting the simulated finding to the Sentinel Verify fixture…',
              updatedAt: new Date().toISOString(),
            }
          : activity,
      ),
    )

    try {
      const exchange = await submitSimulatedFindingToVerify({
        assessmentId: result.assessment_id,
        finding,
      })

      setVerifyResult(exchange)
      setActivities((current) =>
        current.map((activity) =>
          activity.id === 'sentinel-verify'
            ? {
                ...activity,
                status: 'completed' as const,
                detail: 'Sentinel Verify simulated workflow completed with its own response.',
                updatedAt: new Date().toISOString(),
              }
            : activity,
        ),
      )
      console.info('[sentinel-verify:simulation] exchange completed', {
        assessment_id: exchange.assessment_id,
        verifier: exchange.verifier,
        simulated: exchange.simulated,
      })
    } catch (exchangeError) {
      const message =
        exchangeError instanceof Error
          ? exchangeError.message
          : 'The Sentinel Verify simulated exchange failed.'
      setVerifyError(message)
      setActivities((current) =>
        current.map((activity) =>
          activity.id === 'sentinel-verify'
            ? {
                ...activity,
                status: 'failed' as const,
                detail: message,
                updatedAt: new Date().toISOString(),
              }
            : activity,
        ),
      )
    } finally {
      setVerifyBusy(false)
    }
  }

  function handleExport() {
    if (!result) return

    const payload = {
      export_format: 'sentinel-assessment-export/v1',
      exported_at: new Date().toISOString(),
      execution_mode: result.execution_mode,
      simulated: result.simulated,
      run_id: result.run_id ?? result.assessment_id,
      result,
    }

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `sentinel-assessment-${result.assessment_id}-${result.execution_mode}.json`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  function handleClearPersisted() {
    clearPersistedAssessment()
    setLastPersisted(null)
  }

  const counts = ACTIVITY_STATUSES.reduce((accumulator, status) => {
    accumulator[status] = activities.filter((activity) => activity.status === status).length
    return accumulator
  }, {} as Record<ActivityState['status'], number>)

  return (
    <main className="dashboard">
      <header className="dashboard__header">
        <div>
          <p className="dashboard__eyebrow">Sentinel · Assessment runtime</p>
          <h1>Sentinel assessment workspace</h1>
          <p className="dashboard__intro">
            Run a bounded configuration review in explicit LIVE or SIMULATION mode. Simulation
            uses deterministic fixtures and never consumes AI credits. Live uses the configured
            provider and actual agents, with no silent fallback.
          </p>
        </div>
        <span className={`mode-pill mode-pill--${mode}`}>
          {mode === 'simulation' ? 'SIMULATION · FIXTURES' : 'LIVE · CONFIGURED PROVIDER'}
        </span>
      </header>

      <AssessmentPanel
        mode={mode}
        onModeChange={setMode}
        request={request}
        onRequestChange={setRequest}
        busy={busy}
        error={error}
        onRun={handleRun}
        result={result}
        verifyBusy={verifyBusy}
        verifyResult={verifyResult}
        verifyError={verifyError}
        onRequestVerify={handleVerify}
        onExport={handleExport}
        lastPersisted={lastPersisted}
        onClearPersisted={handleClearPersisted}
      />

      <section className="activity-section" aria-labelledby="activity-list-heading">
        <div className="activity-list__heading">
          <div>
            <h2 id="activity-list-heading">Assessment workflow</h2>
            <p>
              Statuses are driven by orchestration events, including simulated specialist and
              coordinator events.
            </p>
          </div>
          <span>{activities.length} agents</span>
        </div>

        <section className="status-overview" aria-label="Activity totals">
          {ACTIVITY_STATUSES.map((status) => (
            <div className="status-overview__item" key={status}>
              <span className="status-overview__label">{status}</span>
              <strong>{counts[status]}</strong>
            </div>
          ))}
        </section>

        <div className="activity-list">
          {activities.map((activity) => (
            <AgentActivityCard key={activity.id} activity={activity} />
          ))}
        </div>
      </section>

      <p className="dashboard__footnote">
        Simulated results are fixture-based and are not genuine AI verification. Live results use
        the configured provider. Failed live runs never fall back to simulation.
      </p>
    </main>
  )
}

export default AgentActivityDashboard