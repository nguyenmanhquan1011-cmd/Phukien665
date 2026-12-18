export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.PK665_ENABLE_SCHEDULER !== '1') return
  const { store } = await import('./lib/runtime')
  const interval = setInterval(async () => {
    try {
      for (const task of await (await store()).runDue()) {
        if ('message' in task) console.error('PK665 publish job', task.id, task.message)
      }
    } catch {
      console.error('PK665 publish job unavailable')
    }
  }, 15000)
  interval.unref()
}
