import { useEffect, useRef, useState } from 'react'
import {
  GIG_DESCRIPTION_MAX_LENGTH,
  GIG_TITLE_MAX_LENGTH,
  PACKAGE_TIERS,
  TAGS_MAX_COUNT,
  gigService,
} from '../services/gig.service'
import { ImageUploader } from './ImageUploader'
import { PackagesEditor } from './PackagesEditor'

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'PAUSED', label: 'Paused' },
]

export function GigForm({ gig = gigService.getEmptyGig(), categories = [], onSave }) {
  const [fields, setFields] = useState(() => ({
    title: gig.title,
    category: gig.category,
    description: gig.description,
    tagsText: gig.tags.join(', '),
    status: gig.status,
  }))
  const [packages, setPackages] = useState(() =>
    PACKAGE_TIERS.map(
      (tier) => gig.packages.find((pkg) => pkg.tier === tier) ?? gigService.getEmptyPackage(tier),
    ),
  )
  const [images, setImages] = useState(gig.images)
  const [submitCount, setSubmitCount] = useState(0)
  const [isSaving, setIsSaving] = useState(false)
  const formRef = useRef(null)

  const tags = parseTags(fields.tagsText)
  const errors = gigService.validateGig({ ...fields, tags })
  const isSubmitted = submitCount > 0

  useEffect(() => {
    if (submitCount) formRef.current?.querySelector('[aria-invalid="true"]')?.focus()
  }, [submitCount])

  function handleChange({ target }) {
    setFields((prevFields) => ({ ...prevFields, [target.name]: target.value }))
  }

  function getError(field) {
    return isSubmitted ? errors[field] : ''
  }

  async function handleSubmit(ev) {
    ev.preventDefault()
    setSubmitCount((prevCount) => prevCount + 1)
    const hasErrors =
      Object.values(errors).some(Boolean) ||
      packages.some((pkg) => Object.values(gigService.validatePackage(pkg)).some(Boolean))
    if (hasErrors) return

    setIsSaving(true)
    try {
      await onSave({
        title: fields.title.trim(),
        category: fields.category,
        description: fields.description.trim(),
        tags,
        images,
        status: fields.status,
        packages: packages.map(toSavedPackage),
      })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form className="gig-form" onSubmit={handleSubmit} noValidate ref={formRef}>
      <section className="gig-form-section" aria-labelledby="gig-overview-title">
        <h2 id="gig-overview-title">Overview</h2>

        <div className="form-field">
          <label htmlFor="gig-title">Gig title</label>
          <div className="field-input">
            <textarea
              id="gig-title"
              name="title"
              rows="2"
              placeholder="I will do something I'm really good at"
              value={fields.title}
              onChange={handleChange}
              aria-invalid={!!getError('title')}
              aria-describedby="gig-title-error"
            />
            <div className="field-footer">
              <p id="gig-title-error" className="field-error">
                {getError('title')}
              </p>
              <span className="char-count">
                {fields.title.length} / {GIG_TITLE_MAX_LENGTH} max
              </span>
            </div>
          </div>
        </div>

        <div className="form-field">
          <label htmlFor="gig-category">Category</label>
          <div className="field-input">
            <select
              id="gig-category"
              name="category"
              value={fields.category}
              onChange={handleChange}
              aria-invalid={!!getError('category')}
              aria-describedby="gig-category-error"
            >
              <option value="">Select a category</option>
              {categories.map(({ slug, name }) => (
                <option key={slug} value={slug}>
                  {name}
                </option>
              ))}
            </select>
            <p id="gig-category-error" className="field-error">
              {getError('category')}
            </p>
          </div>
        </div>

        <div className="form-field">
          <label htmlFor="gig-tags">Tags</label>
          <div className="field-input">
            <input
              id="gig-tags"
              name="tagsText"
              placeholder="logo, branding, minimalist"
              value={fields.tagsText}
              onChange={handleChange}
              aria-invalid={!!getError('tags')}
              aria-describedby="gig-tags-hint gig-tags-error"
            />
            <p id="gig-tags-hint" className="field-hint">
              Up to {TAGS_MAX_COUNT} tags, separated by commas
            </p>
            <p id="gig-tags-error" className="field-error">
              {getError('tags')}
            </p>
          </div>
        </div>

        <div className="form-field">
          <label htmlFor="gig-status">Status</label>
          <div className="field-input">
            <select id="gig-status" name="status" value={fields.status} onChange={handleChange}>
              {STATUS_OPTIONS.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="gig-form-section" aria-labelledby="gig-pricing-title">
        <h2 id="gig-pricing-title">Pricing</h2>
        <PackagesEditor packages={packages} onChange={setPackages} showAllErrors={isSubmitted} />
      </section>

      <section className="gig-form-section" aria-labelledby="gig-description-title">
        <h2 id="gig-description-title">Description</h2>
        <div className="form-field">
          <label htmlFor="gig-description">Gig description</label>
          <div className="field-input">
            <textarea
              id="gig-description"
              name="description"
              rows="8"
              placeholder="Briefly describe your gig"
              value={fields.description}
              onChange={handleChange}
              aria-invalid={!!getError('description')}
              aria-describedby="gig-description-error"
            />
            <div className="field-footer">
              <p id="gig-description-error" className="field-error">
                {getError('description')}
              </p>
              <span className="char-count">
                {fields.description.length} / {GIG_DESCRIPTION_MAX_LENGTH} max
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="gig-form-section" aria-labelledby="gig-gallery-title">
        <h2 id="gig-gallery-title">Gallery</h2>
        <ImageUploader images={images} onChange={setImages} />
      </section>

      <div className="gig-form-actions">
        <button type="submit" className="save-btn" disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Save'}
        </button>
      </div>
    </form>
  )
}

function parseTags(tagsText) {
  const tags = tagsText
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
  return [...new Set(tags)]
}

function toSavedPackage({ tier, title, description, price, daysToMake, revisions, features }) {
  return {
    tier,
    title: title.trim(),
    description: description.trim(),
    price: Number(price),
    daysToMake: Number(daysToMake),
    revisions: Number(revisions),
    features,
  }
}
