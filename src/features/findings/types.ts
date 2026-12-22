export type FindingCategory =
  | 'configuration'
  | 'identity'
  | 'network'
  | 'data-protection'
  | 'audit-logging'

export type FindingSeverity = 'info' | 'low' | 'medium' | 'high' | 'critical' 

export type VerificationStatus =
  | 'verified'
  | 'unverified'
  | 'inconclusive'

export interface EvidenceReference {
  referenceId: string
  description: string
}

export interface SecurityFinding {
  findingId: string
  category: FindingCategory
  severity: FindingSeverity
  title: string
  description: string
  evidenceReferences: EvidenceReference[]
  verificationStatus: VerificationStatus
  limitations?: string[]
}
