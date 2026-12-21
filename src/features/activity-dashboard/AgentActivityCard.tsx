import ActivityStatusBadge from './ActivityStatusBadge'
import type { AgentActivity, ActivityStatus } from './types'

interface AgentActivityCardProps {
  activity: AgentActivity
  onAdvance: (activityId: string) => void
}

const actionLabels: Record<ActivityStatus, string> = {
  pending: 'Start task',
  running: 'Complete task',
  completed: 'Completed',
}

function AgentActivityCard({
  activity,
  onAdvance,
}: AgentActivityCardProps) {
  const isCompleted = activity.status === 'completed'

  return (
    <article className="activity-card">
      <div className="activity-card__main">
        <div className="activity-card__heading">
          <h3>{activity.agentName}</h3>
          <ActivityStatusBadge status={activity.status} />
        </div>
        <p>{activity.description}</p>
      </div>
      <button
        className="activity-card__action"
        type="button"
        disabled={isCompleted}
        onClick={() => onAdvance(activity.id)}
        aria-label={`${actionLabels[activity.status]} for ${activity.agentName}`}
      >
        {actionLabels[activity.status]}
      </button>
    </article>
  )
}

export default AgentActivityCard
