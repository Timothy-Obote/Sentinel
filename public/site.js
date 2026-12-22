const status = document.querySelector('#assistant-status')

async function startAssistant() {
  if (!status) {
    throw new Error('Assistant status element is missing.')
  }

  const siteBase = new URL('./', import.meta.url).href

  try {
    const { boot } = await import('./runtime/index.js')
    const { engine } = await boot('#agent-app', {
      originUrl: siteBase,
      sandboxWorkerUrl: new URL('runtime/sandbox-worker.js', siteBase).href,
    })
    const needsKey =
      !engine.mockLLM &&
      !engine.publisherFundedLLM &&
      (!engine.byokKey || engine.byokKey === 'demo')

    status.textContent = needsKey
      ? 'Add your AI provider key in AI model settings to start a conversation.'
      : 'Assistant loaded. You can start a conversation; the dashboard remains available independently.'
  } catch (error) {
    status.textContent =
      'The assistant could not load. The dashboard remains available.'
    console.error('Assistant startup failed', error)
  }
}

void startAssistant()

const verifyPanel = document.querySelector('#verify-cors-test')
const verifyConsent = document.querySelector('#verify-cors-consent')
const verifyButton = document.querySelector('#verify-cors-load')
const verifyStatus = document.querySelector('#verify-cors-status')
const sentinelOrigin = 'http://localhost:4173'
const verifyOrigin = 'http://127.0.0.1:5174'

if (
  location.origin === sentinelOrigin &&
  verifyPanel &&
  verifyConsent instanceof HTMLInputElement &&
  verifyButton instanceof HTMLButtonElement &&
  verifyStatus
) {
  verifyPanel.hidden = false
  verifyButton.disabled = !verifyConsent.checked

  verifyConsent.addEventListener('change', () => {
    verifyButton.disabled = !verifyConsent.checked
  })

  verifyButton.addEventListener('click', async () => {
    if (!verifyConsent.checked) return

    verifyButton.disabled = true
    verifyStatus.textContent = 'Fetching public network files…'
    const options = {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    }

    try {
      const manifestUrl = new URL('/agent-manifest.json', verifyOrigin)
      const manifestResponse = await fetch(manifestUrl, options)
      if (!manifestResponse.ok) {
        throw new Error(`Manifest request failed with HTTP ${manifestResponse.status}.`)
      }

      const manifest = await manifestResponse.json()
      const networkEntry = Array.isArray(manifest.networks)
        ? manifest.networks.find((entry) => entry?.name === 'sentinel-verify')
        : null
      if (!networkEntry || typeof networkEntry.hocon !== 'string') {
        throw new Error('The public manifest has no Sentinel Verify network entry.')
      }

      const networkUrl = new URL(networkEntry.hocon, manifestUrl)
      if (
        networkUrl.origin !== verifyOrigin ||
        networkUrl.protocol !== 'http:' ||
        networkUrl.username ||
        networkUrl.password
      ) {
        throw new Error('The manifest points outside the approved local Verify origin.')
      }

      const networkResponse = await fetch(networkUrl, options)
      if (!networkResponse.ok) {
        throw new Error(`Network request failed with HTTP ${networkResponse.status}.`)
      }

      const network = await networkResponse.json()
      if (
        !Array.isArray(network.tools) ||
        !network.tools.some((agent) => agent?.name === networkEntry.front_man)
      ) {
        throw new Error('The resolved network does not contain its declared front agent.')
      }

      const agentNames = network.tools.map((agent) => agent.name).join(', ')
      verifyStatus.textContent =
        `Loaded public metadata for ${manifest.brand}: network ${networkEntry.name}, ` +
        `front agent ${networkEntry.front_man}; agents: ${agentNames}.`
    } catch (error) {
      verifyStatus.textContent =
        'Could not load the public network files. Check that the Verify server is running and its CORS origin matches Sentinel.'
      console.error('Sentinel Verify public metadata request failed', error)
    } finally {
      verifyButton.disabled = !verifyConsent.checked
    }
  })
}
