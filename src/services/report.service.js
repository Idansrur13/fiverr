const STORAGE_KEY = 'gig_reports'

export const REPORT_REASONS = [
  'Non-original content',
  'Inappropriate Gig',
  'Trademark violation',
  'Copyright violation',
  'Spam or scam',
  'Something else',
]

export const reportService = {
  add,
  hasReported,
}

async function add({ gigId, userId, reason, details = '' }) {
  if (!REPORT_REASONS.includes(reason)) throw new Error('Choose a reason for the report')
  const report = {
    gigId,
    userId,
    reason,
    details: details.trim(),
    createdAt: new Date().toISOString(),
  }
  const reports = _load().filter((item) => item.gigId !== gigId || item.userId !== userId)
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...reports, report]))
  return report
}

async function hasReported(userId, gigId) {
  return _load().some((report) => report.gigId === gigId && report.userId === userId)
}

function _load() {
  try {
    const reports = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return Array.isArray(reports) ? reports : []
  } catch {
    return []
  }
}
