export type ActivityStatus = 'pending' | 'running' | 'completed'

export interface AgentActivity {
  id: string
  agentName: string
  description: string
  status: ActivityStatus
}
