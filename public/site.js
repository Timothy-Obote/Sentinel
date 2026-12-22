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
