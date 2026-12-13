import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { SearchBar } from './SearchBar'

// The new fiverr.com home's "Find freelance talent, your way" (#202). There's no real AI
// headhunter here, so that card leads to Explore.
export function FindTalent() {
  return (
    <section className="find-talent" aria-labelledby="find-talent-title">
      <h2 id="find-talent-title">Find freelance talent, your way</h2>
      <div className="find-talent-cards">
        <article className="find-talent-card">
          <h3>Search by service</h3>
          <p>Browse the services and narrow them down by budget, delivery time and seller.</p>
          <SearchBar placeholder="Search for any service..." />
        </article>
        <article className="find-talent-card">
          <h3>Hire with an AI headhunter</h3>
          <p>
            Not sure what to look for? Start from every service and let the filters narrow it down.
          </p>
          <Link to="/explore" className="find-talent-link">
            Browse services
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </article>
      </div>
    </section>
  )
}
