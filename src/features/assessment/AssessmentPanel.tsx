import type { AssessmentResponse, ExecutionMode } from './contract'
import type { PersistedAssessment } from './storage'
import type { VerifyResponse } from '../simulation/verify-contract'

interface AssessmentPanelProps {
  mode: ExecutionMode
  onModeChange: (mode: ExecutionMode) => void
  request: string
  onRequestChange: (value: string) => void
  busy: boolean
  error: string | null
  onRun: () => void
  result: AssessmentResponse | null
  verifyBusy: boolean
  verifyResult: VerifyResponse | null
  verifyError: string | null
  onRequestVerify: () => void
  onExport: () => void
  lastPersisted: PersistedAssessment | null
  onClearPersisted: () => void
}

const statusLabels: Record<AssessmentResponse['status'], string> = {
  succeeded: 'Succeeded',
  failed: 'Failed',
}

function modeLabel(mode: ExecutionMode): string {
  return mode === 'simulation' ? 'SIMULATION' : 'LIVE'
}

function AssessmentPanel({
  mode,
  onModeChange,
  request,
  onRequestChange,
  busy,
  error,
  onRun,
  result,
  verifyBusy,
  verifyResult,
  verifyError,
  onRequestVerify,
  onExport,
  lastPersisted,
  onClearPersisted,
}: AssessmentPanelProps) {
  const canRequestVerify =
    result?.status === 'succeeded' && result.execution_mode === 'simulation'

  const pendingFinding = result?.findings.length ? result.findings[0] : null

  return (
    <section className="assessment-panel" aria-labelledby="assessment-heading">
      <div className="assessment-panel__heading">
        <div>
          <p className="dashboard__eyebrow">Assessment execution</p>
          <h2 id="assessment-heading">Run a Sentinel assessment</h2>
          <p>
            Choose an explicit mode. Simulation uses deterministic fixtures and never calls an AI
            provider. Live uses the configured provider and actual agents, with no automatic
            fallback to simulation.
          </p>
        </div>
        <span className={`mode-pill mode-pill--${mode}`}>{modeLabel(mode)}</span>
      </div>

      <div className={`mode-banner mode-banner--${mode}`} role="status">
        <strong>Execution mode: {modeLabel(mode)}</strong>
        <span>
          {mode === 'simulation'
            ? 'Deterministic fixtures. No AI API credits and no live model requests.'
            : 'Configured provider and actual AI agents. This may consume provider credits.'}
        </span>
      </div>

      <fieldset className="mode-switcher">
        <legend>Execution mode</legend>
        <label>
          <input
            type="radio"
            name="execution-mode"
            checked={mode === 'simulation'}
            onChange={() => onModeChange('simulation')}
          />
          <span>
            <strong>Simulation</strong>
            <small>Deterministic fixtures for development and end-to-end workflow tests.</small>
          </span>
        </label>
        <label>
          <input
            type="radio"
            name="execution-mode"
            checked={mode === 'live'}
            onChange={() => onModeChange('live')}
          />
          <span>
            <strong>Live</strong>
            <small>Uses the configured provider and actual AI agents. May consume credits.</small>
          </span>
        </label>
      </fieldset>

      <p className="mode-note">
        Switching modes does not change an in-progress or saved result. A failed live run is
        reported as failed and never silently retried in simulation.
      </p>

      <form
        className="assessment-form"
        onSubmit={(event) => {
          event.preventDefault()
          onRun()
        }}
      >
        <label htmlFor="assessment-request">Configuration excerpt and review question</label>
        <textarea
          id="assessment-request"
          value={request}
          onChange={(event) => onRequestChange(event.target.value)}
          placeholder="Example: audit_logging=false. Review whether audit logging is disabled and what evidence is missing."
          rows={5}
          disabled={busy}
        />
        <div className="assessment-form__actions">
          <button
            className="primary-button"
            type="submit"
            disabled={busy || request.trim().length === 0}
          >
            {busy
              ? 'Running…'
              : `Run ${mode === 'simulation' ? 'simulated' : 'live'} assessment`}
          </button>
          <span className="assessment-form__hint">
            {mode === 'simulation'
              ? 'Simulated execution events will drive the activity dashboard.'
              : 'Live execution events will drive the activity dashboard.'}
          </span>
        </div>
      </form>

      {lastPersisted && (
        <div className="last-run">
          <div>
            <strong>Last saved run: {modeLabel(lastPersisted.result.execution_mode)}</strong>
            <span>
              {' '}
              {lastPersisted.result.status} · assessment {lastPersisted.result.assessment_id} ·{' '}
              {new Date(lastPersisted.persisted_at).toLocaleString()}
            </span>
          </div>
          <button type="button" className="text-button" onClick={onClearPersisted}>
            Clear saved run
          </button>
        </div>
      )}

      {error && (
        <div className="result-panel result-panel--failed" role="alert">
          <h3>Assessment could not start</h3>
          <p>{error}</p>
        </div>
      )}

      {result && (
        <div className={`result-panel result-panel--${result.status}`}>
          <div className="result-panel__heading">
            <div>
              <h3>
                Assessment {result.status === 'succeeded' ? 'complete' : 'failed'} ·{' '}
                {modeLabel(result.execution_mode)}
              </h3>
              <p>
                assessment_id: <code>{result.assessment_id}</code>
                {result.run_id ? ` · run_id: ${result.run_id}` : ''}
              </p>
            </div>
            <div className="result-panel__badges">
              <span className={`status-badge status-badge--${result.status}`}>
                {statusLabels[result.status]}
              </span>
              <span className={`mode-pill mode-pill--${result.execution_mode}`}>
                {modeLabel(result.execution_mode)}
              </span>
              {result.simulated && <span className="sim-badge">Fixtures / simulated</span>}
            </div>
          </div>

          {result.error && (
            <div className="error-box" role="alert">
              <strong>{result.error.code}</strong>
              <p>{result.error.message}</p>
              <p>
                Classification: {result.error.kind ?? 'unknown'}
                {typeof result.error.http_status === 'number'
                  ? ` · HTTP ${result.error.http_status}`
                  : ''}
                {result.error.retryable !== undefined
                  ? ` · retryable: ${result.error.retryable ? 'yes' : 'no'}`
                  : ''}
              </p>
            </div>
          )}

          {result.findings.length > 0 ? (
            <div className="finding-list">
              <h4>Findings</h4>
              {result.findings.map((finding) => (
                <article className="finding-card" key={finding.findingId}>
                  <div className="finding-card__heading">
                    <h5>{finding.title}</h5>
                    <span className={`severity-badge severity-badge--${finding.severity}`}>
                      {finding.severity}
                    </span>
                    <span className="category-badge">{finding.category}</span>
                  </div>
                  <p>{finding.description}</p>
                  <p className="finding-meta">
                    Verification: {finding.verificationStatus} · Evidence references:{' '}
                    {finding.evidenceReferences.length}
                  </p>
                  {finding.evidenceReferences.length > 0 && (
                    <ul>
                      {finding.evidenceReferences.map((reference) => (
                        <li key={reference.referenceId}>
                          <code>{reference.referenceId}</code> — {reference.description}
                        </li>
                      ))}
                    </ul>
                  )}
                  {finding.limitations && finding.limitations.length > 0 && (
                    <ul>
                      {finding.limitations.map((limitation) => (
                        <li key={limitation}>Limitation: {limitation}</li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          ) : (
            !result.error && (
              <p className="muted">No findings were returned for this assessment.</p>
            )
          )}

          <div className="result-grid">
            <section>
              <h4>Missing evidence</h4>
              <ul>
                {result.missingEvidence.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
            {result.recommendations && result.recommendations.length > 0 && (
              <section>
                <h4>Recommendations</h4>
                <ul>
                  {result.recommendations.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <section>
            <h4>Assessment limitations</h4>
            <ul>
              {result.limitations.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>

          {result.execution_mode === 'simulation' && (
            <p className="simulation-note">
              This is a deterministic fixture-based simulation. It is not a live AI response and
              is not independent verification.
            </p>
          )}

          <div className="result-panel__actions">
            <button type="button" className="secondary-button" onClick={onExport}>
              Export assessment JSON
            </button>
          </div>
        </div>
      )}

      <section className="verify-panel" aria-labelledby="verify-heading">
        <div className="verify-panel__heading">
          <div>
            <h3 id="verify-heading">Sentinel Verify simulated exchange</h3>
            <p>
              Submit a simulated Sentinel finding to the Sentinel Verify fixture. Verify runs its
              own deterministic workflow and returns its own simulated response. This is not
              independent AI verification.
            </p>
          </div>
          <span className="sim-badge">Fixture-based</span>
        </div>

        {!canRequestVerify ? (
          <p className="muted">
            {result?.status === 'failed'
              ? 'A failed assessment has no finding to submit.'
              : 'Complete a successful simulation assessment to enable the simulated Verify exchange.'}
          </p>
        ) : (
          <>
            {pendingFinding ? (
              <p className="muted">
                Pending finding: <strong>{pendingFinding.title}</strong> ({pendingFinding.severity})
              </p>
            ) : (
              <p className="muted">
                No findings were returned for this assessment.
              </p>
            )}
            <button
              type="button"
              className="secondary-button"
              onClick={onRequestVerify}
              disabled={verifyBusy}
            >
              {verifyBusy ? 'Submitting to Sentinel Verify…' : 'Request Sentinel Verify (simulated)'}
            </button>
          </>
        )}

        {verifyError && (
          <div className="error-box" role="alert">
            <strong>Sentinel Verify exchange failed</strong>
            <p>{verifyError}</p>
          </div>
        )}

        {verifyResult && (
          <div className="result-panel result-panel--succeeded verify-result">
            <h4>
              Sentinel Verify response · {modeLabel(verifyResult.execution_mode)}
            </h4>
            <p className="simulation-note">{verifyResult.simulation_notice}</p>
            <p>
              status: {verifyResult.status} · verifier: {verifyResult.verifier} · assessment_id:{' '}
              <code>{verifyResult.assessment_id}</code>
            </p>
            {verifyResult.findings.length > 0 && (
              <div className="finding-list">
                {verifyResult.findings.map((finding) => (
                  <article className="finding-card" key={finding.findingId}>
                    <h5>{finding.title}</h5>
                    <p>{finding.description}</p>
                    <p className="finding-meta">
                      {finding.severity} · {finding.category} · {finding.verificationStatus}
                    </p>
                  </article>
                ))}
              </div>
            )}
            <div className="result-grid">
              <section>
                <h4>Missing evidence</h4>
                <ul>
                  {verifyResult.missingEvidence.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
              <section>
                <h4>Recommendations</h4>
                <ul>
                  {(verifyResult.recommendations ?? []).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            </div>
            <section>
              <h4>Limitations</h4>
              <ul>
                {verifyResult.limitations.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
            {verifyResult.error && (
              <div className="error-box" role="alert">
                <strong>{verifyResult.error.code}</strong>
                <p>{verifyResult.error.message}</p>
              </div>
            )}
          </div>
        )}
      </section>
    </section>
  )
}

export default AssessmentPanel