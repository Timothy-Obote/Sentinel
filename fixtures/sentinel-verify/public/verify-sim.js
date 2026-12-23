const form = document.querySelector('#verify-form')
const status = document.querySelector('#status')
const output = document.querySelector('#output')

if (!form || !status || !output) {
  throw new Error('Verify simulation form elements are missing.')
}

function readFinding() {
  const category = document.querySelector('#category')
  const severity = document.querySelector('#severity')
  const verificationStatus = document.querySelector('#verificationStatus')
  const title = document.querySelector('#title')
  const description = document.querySelector('#description')

  if (
    !category ||
    !severity ||
    !verificationStatus ||
    !title ||
    !description
  ) {
    throw new Error('A form field is missing.')
  }

  return {
    findingId: `verify-submit-${crypto.randomUUID()}`,
    category: category.value,
    severity: severity.value,
    title: title.value,
    description: description.value,
    evidenceReferences: [
      {
        referenceId: 'submitted-form',
        description: 'The finding values entered in this local Sentinel Verify simulation form.',
      },
    ],
    verificationStatus: verificationStatus.value,
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  const submitButton = form.querySelector('button')
  status.textContent = 'Submitting to the Sentinel Verify simulated workflow…'
  if (submitButton instanceof HTMLButtonElement) submitButton.disabled = true

  try {
    const assessmentId = `verify-ui-${crypto.randomUUID()}`
    const response = await fetch('/api/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        submission: {
          assessment_id: assessmentId,
          finding: readFinding(),
          execution_mode: 'simulation',
          simulated: true,
        },
      }),
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
    })

    const payload = await response.json().catch(() => null)
    if (!response.ok) {
      status.textContent = `Sentinel Verify returned HTTP ${response.status}.`
      output.textContent = JSON.stringify(payload ?? { error: 'Unknown error.' }, null, 2)
      return
    }

    status.textContent =
      payload?.simulation_notice ??
      'Sentinel Verify simulation completed. This is not independent AI verification.'
    output.textContent = JSON.stringify(payload, null, 2)
  } catch (error) {
    status.textContent = 'Could not reach the Sentinel Verify simulated workflow.'
    output.textContent = String(error instanceof Error ? error.message : error)
  } finally {
    if (submitButton instanceof HTMLButtonElement) submitButton.disabled = false
  }
})