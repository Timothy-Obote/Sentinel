import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import {
  verifySimulatedFinding,
  type VerifyWorkflowInput,
} from './fixtures/sentinel-verify/source/verify-simulation'
import type { SecurityFinding } from './src/features/findings/types'

const SENTINEL_ORIGINS = ['http://localhost:5173', 'http://localhost:4173']

function resolveAllowedOrigin(requestOrigin: string | undefined): string {
  return requestOrigin && SENTINEL_ORIGINS.includes(requestOrigin)
    ? requestOrigin
    : SENTINEL_ORIGINS[0]
}

function setVerificationCorsHeaders(response: {
  setHeader: (name: string, value: string) => void
}, origin: string): void {
  response.setHeader('Access-Control-Allow-Origin', origin)
  response.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept')
  response.setHeader('Vary', 'Origin')
}

function sendJson(
  response: {
    statusCode: number
    setHeader: (name: string, value: string) => void
    end: (body?: string) => void
  },
  statusCode: number,
  body: unknown,
): void {
  response.statusCode = statusCode
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.end(JSON.stringify(body))
}

function verifySimulationPlugin(): Plugin {
  return {
    name: 'sentinel-verify-simulation-api',
    configureServer(server) {
      server.middlewares.use('/api/verify', (req, res) => {
        const origin = resolveAllowedOrigin(req.headers.origin)
        setVerificationCorsHeaders(res, origin)

        if (req.method === 'OPTIONS') {
          res.statusCode = 204
          res.end()
          return
        }

        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'Use POST to submit a simulated finding to Sentinel Verify.' })
          return
        }

        let body = ''
        req.on('data', (chunk: Buffer) => {
          body += chunk.toString('utf8')
        })
        req.on('end', () => {
          try {
            const parsed = JSON.parse(body) as { submission?: VerifyWorkflowInput }
            if (!parsed.submission?.assessment_id || !parsed.submission.finding) {
              sendJson(res, 400, { error: 'Request must include a submission with assessment_id and finding.' })
              return
            }

            const response = verifySimulatedFinding({
              assessment_id: parsed.submission.assessment_id,
              finding: parsed.submission.finding as SecurityFinding,
            })

            sendJson(res, 200, response)
          } catch (error) {
            sendJson(res, 400, {
              error: error instanceof Error ? error.message : 'Invalid Sentinel Verify submission.',
            })
          }
        })
      })
    },
  }
}

export default defineConfig({
  root: fileURLToPath(new URL('./fixtures/sentinel-verify/public/', import.meta.url)),
  server: {
    host: '127.0.0.1',
    port: 5174,
    strictPort: true,
    cors: {
      origin: SENTINEL_ORIGINS,
    },
  },
  plugins: [verifySimulationPlugin()],
})