import { useState } from 'react'
import AgentActivityCard from './AgentActivityCard'
import type { AgentActivity, ActivityStatus } from './types'

const initialActivities: AgentActivity[] = [
  {
    id: 'request-triage',
    agentName: 'Sentinel Coordinator',
    description: 'Organize the incoming assessment request',
    status: 'completed',
  },
  {
    id: 'configuration-review',
    agentName: 'Configuration Reviewer',
    description: 'Review the supplied configuration details',
    status: 'running',
  },
  {
    id: 'evidence-check',
    agentName: 'Evidence Checker',
    description: 'Waiting for supporting assessment material',
    status: 'pending',
  },
]

const statuses: ActivityStatus[] = ['pending', 'running', 'completed' , 'failed']

function nextStatus(status: ActivityStatus): ActivityStatus {
  if (status === 'pending') {
    return 'running'
  }

  if (status === 'running') {
    return 'completed'
  }

  return status
}

function AgentActivityDashboard() {
  const [activities, setActivities] = useState(initialActivities)

  function advanceActivity(activityId: string) {
    setActivities((currentActivities) =>
      currentActivities.map((activity) =>
        activity.id === activityId
          ? { ...activity, status: nextStatus(activity.status) }
          : activity,
      ),
    )
  }

  function failActivity(activityId: string) {
    setActivities((currentActivities) =>
      currentActivities.map((activity) =>
        activity.id === activityId
          ? { ...activity, status: 'failed' }
          : activity,
      ),
    )
  }

  return (
    <main className="dashboard">
      <header className="dashboard__header">
        <div>
          <p className="dashboard__eyebrow">Sentinel · Learning demo</p>
          <h1>Agent activity</h1>
          <p className="dashboard__intro">
            Follow example assessment tasks as they move through the workflow.
          </p>
        </div>
        <span className="dashboard__demo-label">Illustrative data</span>
      </header>

      <section className="status-overview" aria-label="Activity totals">
        {statuses.map((status) => {
          const count = activities.filter(
            (activity) => activity.status === status,
          ).length

          return (
            <div className="status-overview__item" key={status}>
              <span className="status-overview__label">{status}</span>
              <strong>{count}</strong>
            </div>
          )
        })}
      </section>

      <section aria-labelledby="activity-list-heading">
        <div className="activity-list__heading">
          <div>
            <h2 id="activity-list-heading">Assessment workflow</h2>
            <p>Advance each example task independently.</p>
          </div>
          <span>{activities.length} tasks</span>
        </div>
        <div className="activity-list">
          {activities.map((activity) => {

            return (
              <AgentActivityCard
                key={activity.id}
                activity={activity}
                onAdvance={advanceActivity}
                onFail={failActivity}
              />
            )
          })}
        </div>
      </section>

      <p className="dashboard__footnote">
        This demo uses local example data; no agents are running.
      </p>
    </main>
  )
}

export default AgentActivityDashboard
