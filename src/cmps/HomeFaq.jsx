import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'

const FAQS = [
  {
    question: 'What is makerr?',
    answer:
      'makerr is a marketplace for freelance services. Freelancers offer their work as gigs, from logo design to websites, each with a clear price and delivery time.',
  },
  {
    question: 'How do I use makerr?',
    answer:
      'Search for a service or open a category, compare the gigs by price, delivery time and reviews, then choose a package and place your order. You follow the order until it is delivered.',
  },
  {
    question: 'How do I find the right freelancer?',
    answer:
      "Use the filters on Explore: budget, delivery time, and seller details like level, language and country. Every gig shows its rating and reviews, and the seller's profile shows their other gigs.",
  },
  {
    question: 'Are the freelancers on makerr checked?',
    answer:
      'Every seller shows a level, from New Seller to Top Rated, and every review comes from a buyer who completed an order with them, so the ratings reflect real work.',
  },
  {
    question: 'How does payment work?',
    answer:
      'You pay for the package you choose when you place the order. You see the full price, including the service fee, before you pay.',
  },
  {
    question: 'How is makerr different from an agency?',
    answer:
      'You work directly with the freelancer who does the work, pick exactly the package you need, and know the price and delivery time up front, without a retainer or a long contract.',
  },
]

// The new fiverr.com home's FAQs (#202): an accordion where several answers can be open
export function HomeFaq() {
  const [openIdxs, setOpenIdxs] = useState(() => new Set([0]))
  const baseId = useId()

  function onToggle(idx) {
    setOpenIdxs((prevIdxs) => {
      const idxs = new Set(prevIdxs)
      if (idxs.has(idx)) idxs.delete(idx)
      else idxs.add(idx)
      return idxs
    })
  }

  return (
    <section className="home-faq" id="faq" aria-labelledby={`${baseId}-title`}>
      <h2 id={`${baseId}-title`}>FAQs</h2>
      <ul className="home-faq-list">
        {FAQS.map(({ question, answer }, idx) => {
          const isOpen = openIdxs.has(idx)
          const answerId = `${baseId}-answer-${idx}`
          return (
            <li key={question}>
              <h3>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={answerId}
                  onClick={() => onToggle(idx)}
                >
                  {question}
                  <ChevronDown size={20} aria-hidden="true" />
                </button>
              </h3>
              <p id={answerId} hidden={!isOpen}>
                {answer}
              </p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
