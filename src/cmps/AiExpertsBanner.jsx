import { Link } from 'react-router-dom'
import { utilService } from '../services/util.service'

// The new fiverr.com home's AI experts banner (#202)
export function AiExpertsBanner() {
  return (
    <section className="ai-experts-banner" id="ai-experts" aria-labelledby="ai-experts-title">
      <h2 id="ai-experts-title">Automate your business with makerr&apos;s AI experts</h2>
      <p>
        Work with AI specialists who build chatbots, automations and AI agents that save your team
        hours every week.
      </p>
      <Link to={utilService.getExploreUrl({ category: 'ai-services' })}>Find AI Experts</Link>
    </section>
  )
}
