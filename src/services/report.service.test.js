import { describe, it, expect, beforeEach } from 'vitest'
import { reportService } from './report.service'

describe('reportService', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('rejects a report without a known reason', async () => {
    await expect(reportService.add({ gigId: 'g101', userId: 'u1', reason: '' })).rejects.toThrow(
      'Choose a reason for the report',
    )
    expect(localStorage.getItem('gig_reports')).toBeNull()
  })

  it('keeps one report per user and gig', async () => {
    await reportService.add({ gigId: 'g101', userId: 'u1', reason: 'Spam or scam' })
    await reportService.add({ gigId: 'g101', userId: 'u1', reason: 'Copyright violation' })
    await reportService.add({ gigId: 'g101', userId: 'u2', reason: 'Spam or scam' })

    const reports = JSON.parse(localStorage.getItem('gig_reports'))
    expect(reports).toHaveLength(2)
    expect(reports.find((report) => report.userId === 'u1').reason).toBe('Copyright violation')
  })

  it('tells if a user reported a gig', async () => {
    await reportService.add({ gigId: 'g101', userId: 'u1', reason: 'Spam or scam' })

    expect(await reportService.hasReported('u1', 'g101')).toBe(true)
    expect(await reportService.hasReported('u1', 'g102')).toBe(false)
    expect(await reportService.hasReported('u2', 'g101')).toBe(false)
  })

  it('ignores broken stored data', async () => {
    localStorage.setItem('gig_reports', '{broken')

    expect(await reportService.hasReported('u1', 'g101')).toBe(false)
    await reportService.add({ gigId: 'g101', userId: 'u1', reason: 'Spam or scam' })
    expect(JSON.parse(localStorage.getItem('gig_reports'))).toHaveLength(1)
  })
})
