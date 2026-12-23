import ActivityStatusBadge from './ActivityStatusBadge'
import type { ActivityState } from '../assessment/events'

interface AgentActivityCardProps {
  activity: ActivityState
}

function AgentActivityCard({ activity }: AgentActivityCardProps) {
  const mode = activity.executionMode ?? 'simulation'

  return (
    <article className="activity-card">
      <div className="activity-card__main">
        <div className="activity-card__heading">
          <h3>{activity.agentName}</h3>
          <ActivityStatusBadge status={activity.status} />
          <span className={`mode-pill mode-pill--${mode}`}>
            {mode === 'live' ? 'LIVE' : 'SIMULATION'}
          </span>
          {activity.simulated && <span className="sim-badge">fixtures</span>}
        </div>
        <p>{activity.description}</p>
        {activity.detail && <p className="activity-card__detail">{activity.detail}</p>}
      </div>
      {activity.status === 'failed' && (
        <div className="activity-card__error" role="alert">
          {activity.detail ?? 'This task failed. Review the activity before continuing.'}
        </div>
      )}
    </article>
  )
}

export default AgentActivityCard