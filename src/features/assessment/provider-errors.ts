export type ProviderErrorKind =
  | 'payment_required'
  | 'rate_limit'
  | 'authentication'
  | 'authorization'
  | 'network'
  | 'timeout'
  | 'server'
  | 'invalid_request'
  | 'simulated_specialist_failure'
  | 'unknown'

export interface ProviderFailure {
  kind: ProviderErrorKind
  httpStatus?: number
  message: string
  userMessage: string
  retryable: boolean
}

interface ClassificationInput {
  status?: number
  body?: string
  error?: unknown
  timedOut?: boolean
  network?: boolean
}

const SECRET_PATTERNS: RegExp[] = [
  /\bbearer\s+[a-z0-9._~+/-]+=*/gi,
  /(?:api[_-]?key|apikey|token|secret|authorization)\b["']?\s*[:=]\s*["']?[^"'\s,&}]+/gi,
  /\bsk-[A-Za-z0-9_-]{8,}\b/g,
]

export function redactSecrets(
  value: unknown,
  secrets: Array<string | undefined> = [],
): string {
  let text = typeof value === 'string' ? value : safeToString(value)

  for (const secret of secrets) {
    if (secret) text = text.split(secret).join('[redacted]')
  }

  for (const pattern of SECRET_PATTERNS) {
    text = text.replace(pattern, '[redacted]')
  }

  return text
}

function safeToString(value: unknown): string {
  if (typeof value === 'string') return value
  if (value instanceof Error) return `${value.name}: ${value.message}`
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value)
    } catch {
      return String(value)
    }
  }
  return String(value)
}

export function classifyProviderFailure(input: ClassificationInput = {}): ProviderFailure {
  if (input.timedOut) {
    return {
      kind: 'timeout',
      message: 'The AI provider request timed out before a response was received.',
      userMessage:
        'The AI provider did not respond before the timeout. Check connectivity and try again; if it repeats, use a shorter prompt or a different model.',
      retryable: true,
    }
  }

  if (input.network) {
    return {
      kind: 'network',
      message: 'The AI provider request failed before an HTTP response was received.',
      userMessage:
        'Could not reach the AI provider. Check the network, the provider/router URL, and any CORS policy, then try again.',
      retryable: true,
    }
  }

  const status = input.status

  if (status === 402) {
    return {
      kind: 'payment_required',
      httpStatus: status,
      message: redactSecrets(input.body ?? 'HTTP 402 payment required.'),
      userMessage:
        'Payment required or the account balance is insufficient (HTTP 402). Add funds or choose another provider, then try again.',
      retryable: false,
    }
  }

  if (status === 429) {
    return {
      kind: 'rate_limit',
      httpStatus: status,
      message: redactSecrets(input.body ?? 'HTTP 429 rate or usage limit reached.'),
      userMessage:
        'The provider rate or usage limit was reached (HTTP 429). Wait a minute and retry, or choose another provider.',
      retryable: true,
    }
  }

  if (status === 401) {
    return {
      kind: 'authentication',
      httpStatus: status,
      message: redactSecrets(input.body ?? 'HTTP 401 authentication failed.'),
      userMessage:
        'Authentication failed (HTTP 401). Check the API key in AI model settings; do not share or paste the key anywhere.',
      retryable: false,
    }
  }

  if (status === 403) {
    return {
      kind: 'authorization',
      httpStatus: status,
      message: redactSecrets(input.body ?? 'HTTP 403 authorization failed.'),
      userMessage:
        'Authorization failed (HTTP 403). Check the API key permissions and model access in AI model settings.',
      retryable: false,
    }
  }

  if (status === 408) {
    return {
      kind: 'timeout',
      httpStatus: status,
      message: redactSecrets(input.body ?? 'HTTP 408 request timed out.'),
      userMessage:
        'The provider request timed out (HTTP 408). Check connectivity and try again.',
      retryable: true,
    }
  }

  if (status !== undefined && status >= 500) {
    return {
      kind: 'server',
      httpStatus: status,
      message: redactSecrets(input.body ?? `HTTP ${status} provider error.`),
      userMessage: `The AI provider is unavailable or busy (HTTP ${status}). Try again in a moment.`,
      retryable: true,
    }
  }

  if (status !== undefined && status >= 400) {
    return {
      kind: 'invalid_request',
      httpStatus: status,
      message: redactSecrets(input.body ?? `HTTP ${status} request rejected.`),
      userMessage: `The provider rejected the request (HTTP ${status}). Check the model and request configuration.`,
      retryable: false,
    }
  }

  const error = input.error
  if (error instanceof Error) {
    if (error.name === 'AbortError') {
      return classifyProviderFailure({ timedOut: true })
    }
    if (
      error.name === 'TypeError' ||
      /failed to fetch|fetch failed|networkerror|load failed/i.test(error.message)
    ) {
      return classifyProviderFailure({ network: true })
    }
  }

  return {
    kind: 'unknown',
    message: redactSecrets(safeToString(error ?? 'Unknown provider error.')),
    userMessage:
      'The AI provider request failed with an unknown error. Check the configuration and try again.',
    retryable: false,
  }
}

export function providerFailureToError(failure: ProviderFailure): Error {
  const error = new Error(failure.message, { cause: failure })
  error.name = 'ProviderFailureError'
  Object.assign(error, {
    kind: failure.kind,
    httpStatus: failure.httpStatus,
    retryable: failure.retryable,
    userMessage: failure.userMessage,
  })
  return error
}

export function isProviderFailure(value: unknown): value is ProviderFailure {
  return (
    typeof value === 'object' &&
    value !== null &&
    'kind' in value &&
    'userMessage' in value &&
    'retryable' in value
  )
}