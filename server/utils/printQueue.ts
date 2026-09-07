// ============================================================================
// Print job queue — tracks every ticket print request across the restaurant.
// Allows reprinting, tracks what was printed when, and which printer handled it.
// ============================================================================

export type PrintJobStatus = 'pending' | 'printing' | 'done' | 'failed'
export type PrintJobType = 'kitchen' | 'drinks' | 'receipt'

export interface PrintJob {
  id: string
  orderId: string
  type: PrintJobType
  status: PrintJobStatus
  triggeredBy: 'auto' | 'manual'
  actor?: string // who triggered it (waiter name, "system", etc.)
  createdAt: number
  completedAt?: number
  error?: string
}

// In-memory queue (persists for server lifetime; on serverless, resets per cold start)
const jobs: PrintJob[] = []
const MAX_JOBS = 200

export function createPrintJob(
  orderId: string,
  type: PrintJobType,
  triggeredBy: 'auto' | 'manual' = 'manual',
  actor?: string,
): PrintJob {
  const job: PrintJob = {
    id: crypto.randomUUID(),
    orderId,
    type,
    status: 'pending',
    triggeredBy,
    actor,
    createdAt: Date.now(),
  }
  jobs.unshift(job)
  if (jobs.length > MAX_JOBS) jobs.pop()
  return job
}

export function getPrintJobs(orderId?: string): PrintJob[] {
  if (orderId) return jobs.filter(j => j.orderId === orderId)
  return [...jobs]
}

export function getPendingJobs(): PrintJob[] {
  return jobs.filter(j => j.status === 'pending')
}

export function markJobStatus(jobId: string, status: PrintJobStatus, error?: string): void {
  const job = jobs.find(j => j.id === jobId)
  if (!job) return
  job.status = status
  if (status === 'done' || status === 'failed') {
    job.completedAt = Date.now()
    job.error = error
  }
}

/** Get the print history for an order — what was printed, when, by whom. */
export function getOrderPrintHistory(orderId: string): PrintJob[] {
  return jobs.filter(j => j.orderId === orderId).sort((a, b) => b.createdAt - a.createdAt)
}
