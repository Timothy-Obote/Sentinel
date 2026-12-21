import ActivityStatusBadge from './ActivityStatusBadge'
import type { AgentActivity, ActivityStatus } from './types'

interface AgentActivityCardProps {
  activity: AgentActivity
  onAdvance: (activityId: string) => void
  onFail: (activityId: string) => void
}

const actionLabels: Record<ActivityStatus, string> = {
  pending: 'Start task',
  running: 'Complete task',
  completed: 'Completed',
  failed: 'Failed',
}

function AgentActivityCard({
  activity,
  onAdvance,
  onFail,
}: AgentActivityCardProps) {
  const isTerminal = activity.status === 'completed' || activity.status === 'failed'

  return (
    <article className="activity-card">
      <div className="activity-card__main">
        <div className="activity-card__heading">
          <h3>{activity.agentName}</h3>
          <ActivityStatusBadge status={activity.status} />
        </div>
        <p>{activity.description}</p>
      </div>
      <div className="activity-card__actions">
        <button
          className="activity-card__action"
          type="button"
          disabled={isTerminal}
          onClick={() => onAdvance(activity.id)}
          aria-label={`${actionLabels[activity.status]} for ${activity.agentName}`}
        >
          {actionLabels[activity.status]}
        </button>

        {activity.status === 'running' && (
          <button
            className="activity-card__action"
            type="button"
            onClick={() => onFail(activity.id)}
          >
            Mark as failed
          </button>
        )}
      </div>
      {activity.status === 'failed' && (
        <p className="activity-card__error" role="alert">
          This task failed. Review the activity before continuing.
        </p>
      )}
    </article>
  )
}

export default AgentActivityCard
