import type { AssessmentResponse, ExecutionMode } from './contract'

export interface SimulatedSpecialistInput {
  request: string
  runId: string
  executionMode: ExecutionMode
  forceFailure?: boolean
}

export class SimulatedSpecialistFailure extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SimulatedSpecialistFailure'
  }
}

const AUDIT_LOGGING_PATTERNS = [
  /audit[_ -]?logging\s*[=:]\s*(?:false|off|disabled|0)\b/i,
  /audit[_ -]?logging\s+(?:is\s+)?(?:disabled|off|not enabled)\b/i,
]

const PUBLIC_ADMIN_PATTERNS = [
  /public[_ -]?admin(?:istrator)?\s*[=:]\s*(?:true|yes|enabled|1)\b/i,
  /admin(?:istrator)?(?: panel| interface)?\s+(?:is\s+)?(?:publicly\s+)?(?:reachable|exposed|accessible)\b/i,
]

const TLS_PATTERNS = [
  /\b(?:tls|ssl)\b[^\n]{0,80}\b(?:disabled|off|none|expired|invalid|untrusted)\b/i,
  /\b(?:tls|ssl)\s+(?:version|certificate)[^\n]{0,40}\b(?:disabled|missing|expired)\b/i,
]

const MFA_PATTERNS = [
  /\b(?:mfa|multi[- ]?factor authentication)\b[^\n]{0,80}\b(?:disabled|off|not enabled|missing)\b/i,
]

interface FindingSpec {
  category: 'configuration' | 'identity' | 'network' | 'data-protection' | 'audit-logging'
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical'
  title: string
  description: string
  referenceId: string
  evidenceDescription: string
  recommendation: string
  missingEvidence: string[]
  limitation: string
}

const findingSpecs: FindingSpec[] = [
  {
    category: 'audit-logging',
    severity: 'high',
    title: 'Confirmed: audit logging is disabled in the supplied excerpt',
    description:
      'Confirmed from the supplied configuration excerpt: the audit logging setting is explicitly disabled or off. This is a confirmed observation about the supplied text only; it is not evidence that the deployed system has auditing disabled.',
    referenceId: 'supplied-excerpt:audit_logging',
    evidenceDescription:
      'The user-supplied configuration excerpt contains an audit logging setting set to false/off/disabled.',
    recommendation:
      'Enable audit logging for security-relevant administrative and authentication events, then confirm the effective setting at runtime.',
    missingEvidence: [
      'The effective audit logging value from the deployed system or authoritative configuration source.',
      'Audit log coverage, destination, retention, and integrity protections.',
    ],
    limitation:
      'The supplied excerpt does not prove the runtime value of the setting on any live system.',
  },
  {
    category: 'identity',
    severity: 'critical',
    title: 'Potential weakness: administrative access appears publicly reachable',
    description:
      'Potential weakness (not confirmed against a live system): the supplied excerpt indicates that an administrative interface or administrative access is publicly exposed or enabled without an apparent network restriction. This must not be read as confirmation that the interface is reachable from the internet.',
    referenceId: 'supplied-excerpt:public_admin',
    evidenceDescription:
      'The user-supplied configuration excerpt indicates a public administrative setting or an exposed administrative interface.',
    recommendation:
      'Restrict administrative interfaces to a private network or VPN, enforce strong authentication, and verify the effective binding address from the deployed system.',
    missingEvidence: [
      'The actual bind address, firewall rules, and network path for the administrative interface.',
      'Authentication, authorization, and lockout configuration for administrative access.',
    ],
    limitation:
      'Public exposure in a configuration excerpt is a potential weakness until confirmed against network and runtime evidence.',
  },
  {
    category: 'network',
    severity: 'high',
    title: 'Confirmed: transport security appears disabled or weakened in the supplied excerpt',
    description:
      'Confirmed from the supplied configuration excerpt: a TLS or SSL setting is disabled, set to none, or reported as expired or invalid. This is a confirmed observation about the supplied text only; certificate and protocol state must be verified against the live endpoint.',
    referenceId: 'supplied-excerpt:tls',
    evidenceDescription:
      'The user-supplied configuration excerpt contains a TLS or SSL setting described as disabled, off, none, expired, or invalid.',
    recommendation:
      'Enable current TLS, restore or renew the certificate, and verify protocol versions, cipher suites, and certificate validity against the live endpoint.',
    missingEvidence: [
      'The live endpoint certificate chain, protocol versions, and cipher suites.',
      'The authoritative TLS/SSL configuration and any terminating proxy or load balancer settings.',
    ],
    limitation:
      'A configuration excerpt cannot confirm the certificate or protocol state of a running endpoint.',
  },
  {
    category: 'identity',
    severity: 'high',
    title: 'Confirmed: multi-factor authentication appears disabled in the supplied excerpt',
    description:
      'Confirmed from the supplied configuration excerpt: multi-factor authentication is explicitly disabled, off, or not enabled. This is a confirmed observation about the supplied text only; it is not evidence about every authentication path in the deployed system.',
    referenceId: 'supplied-excerpt:mfa',
    evidenceDescription:
      'The user-supplied configuration excerpt contains an MFA or multi-factor authentication setting set to disabled/off/not enabled.',
    recommendation:
      'Enforce multi-factor authentication for administrative and remote access, then verify coverage across all authentication paths.',
    missingEvidence: [
      'MFA enforcement coverage for each identity provider, application, and access path.',
      'Authentication policy, exception accounts, and recovery-process configuration.',
    ],
    limitation:
      'The supplied excerpt may not cover every authentication path or identity provider.',
  },
]

function matches(patterns: RegExp[], request: string): boolean {
  return patterns.some((pattern) => pattern.test(request))
}

function buildSpecialistResponse(input: SimulatedSpecialistInput): AssessmentResponse {
  const request = input.request
  const selected: FindingSpec[] = []

  if (matches(AUDIT_LOGGING_PATTERNS, request)) selected.push(findingSpecs[0])
  if (matches(PUBLIC_ADMIN_PATTERNS, request)) selected.push(findingSpecs[1])
  if (matches(TLS_PATTERNS, request)) selected.push(findingSpecs[2])
  if (matches(MFA_PATTERNS, request)) selected.push(findingSpecs[3])

  const findings = selected.map((spec, index) => ({
    findingId: `finding-${index + 1}`,
    category: spec.category,
    severity: spec.severity,
    title: spec.title,
    description: spec.description,
    evidenceReferences: [
      {
        referenceId: spec.referenceId,
        description: spec.evidenceDescription,
      },
    ],
    verificationStatus: 'unverified' as const,
    limitations: [spec.limitation],
  }))

  const missingEvidence = [
    'The effective configuration from the deployed system or the authoritative configuration source.',
    'Evidence covering every relevant environment, identity provider, network path, and administrative interface.',
    'A dated export or scan that can be compared with the supplied excerpt.',
    ...selected.flatMap((spec) => spec.missingEvidence),
  ]

  const limitations = [
    'This response is generated by deterministic Sentinel simulation fixtures, not by a live AI model.',
    'No live-system checks, scans, configuration reads, or network probes were performed.',
    'Findings describe the supplied excerpt only and are not proof that a system is secure or insecure.',
    'Findings have not been independently verified by Sentinel Verify.',
    ...selected.map((spec) => spec.limitation),
  ]

  const recommendations = selected.length
    ? selected.map((spec) => spec.recommendation)
    : [
        'Provide a small, non-sensitive configuration excerpt and the specific control or risk you want reviewed.',
        'Confirm the effective configuration from the deployed system or an authoritative source before acting on any finding.',
      ]

  return {
    assessment_id: `${input.runId}-specialist`,
    status: 'succeeded',
    findings,
    missingEvidence: [...new Set(missingEvidence)],
    limitations: [...new Set(limitations)],
    execution_mode: input.executionMode,
    simulated: true,
    recommendations,
    run_id: input.runId,
  }
}

export async function runSimulatedSpecialist(
  input: SimulatedSpecialistInput,
): Promise<AssessmentResponse> {
  if (input.forceFailure) {
    throw new SimulatedSpecialistFailure(
      'Simulated specialist execution failed by deterministic fixture configuration.',
    )
  }

  return buildSpecialistResponse(input)
}

export function createSimulatedSpecialist() {
  return async (input: SimulatedSpecialistInput): Promise<AssessmentResponse> => {
    return runSimulatedSpecialist(input)
  }
}