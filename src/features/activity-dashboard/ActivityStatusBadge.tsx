import type { ActivityStatus } from './types'

interface ActivityStatusBadgeProps {
  status: ActivityStatus
}

const statusLabels: Record<ActivityStatus, string> = {
  pending: 'Pending',
  running: 'Running',
  completed: 'Completed',
  failed: 'Failed',
}

function ActivityStatusBadge({ status }: ActivityStatusBadgeProps) {
  return (
    <span className={`status-badge status-badge--${status}`}>
      <span className="status-badge__dot" aria-hidden="true" />
      {statusLabels[status]}
    </span>
  )
}

export default ActivityStatusBadge
