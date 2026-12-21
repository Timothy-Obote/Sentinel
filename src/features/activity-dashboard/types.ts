export type ActivityStatus = 'pending' | 'running' | 'completed' | 'failed'

export interface AgentActivity {
  id: string
  agentName: string
  description: string
  status: ActivityStatus
}
