import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { errorMessage } from '../../api.ts'
import { useApp } from '../../context/useApp.ts'
import Button from '../ui/Button.tsx'
import { buttonClasses } from '../ui/buttonStyles.ts'
import { Field, SelectField } from '../ui/FormFields.tsx'
import SuccessState from '../ui/SuccessState.tsx'
import DashPageHeader from './DashPageHeader.tsx'

const FALLBACK_CATEGORIES = [
  'Animal manure',
  'Poultry waste',
  'Rice by-products',
  'Crop residues',
  'Coconut by-products',
  'Other agricultural residues',
]

export default function RequirementForm() {
  const { categories, createRequest } = useApp()
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const categoryOptions = categories.length
    ? categories.map((item) => item.name)
    : FALLBACK_CATEGORIES

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    const material = data.get('material')?.toString().trim() || ''
    const quantity = Number(data.get('quantity'))
    const location = data.get('location')?.toString().trim() || ''
    if (!material || !quantity || quantity <= 0 || !location) {
      setError('Add a material, quantity, and delivery location to continue.')
      return
    }
    const priceValue = data.get('price')?.toString()
    setSubmitting(true)
    setError('')
    try {
      await createRequest({
        material,
        category: data.get('category')?.toString() || categoryOptions[0],
        quantity,
        unit: data.get('unit')?.toString() || 'MT',
        price: priceValue ? Number(priceValue) : null,
        location,
        condition: data.get('condition')?.toString() || 'Flexible',
        date: data.get('date')?.toString() || '',
        notes: data.get('notes')?.toString() || '',
      })
      setDone(true)
      form.reset()
    } catch (err) {
      setError(errorMessage(err, 'Could not post the requirement.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <DashPageHeader
        eyebrow="Buyer workspace"
        title="Post a sourcing requirement"
        text="Describe what you’re looking for so matching sellers can respond."
      />
      {done ? (
        <div className="min-w-0 max-w-[700px] rounded-[3px] border border-line bg-surface p-[17px] max-md:p-[13px]">
          <SuccessState
            className="px-2.5 pt-[25px] pb-[15px]"
            title="Requirement posted."
            text="Your request is now listed in the buyer requests directory."
            close={() => setDone(false)}
          />
          <Link
            className={buttonClasses({ variant: 'outline-dark', className: 'mx-auto mb-3 flex w-fit' })}
            to="/requests"
          >
            View buyer requests
          </Link>
        </div>
      ) : (
        <form
          className="flex max-w-[850px] min-w-0 flex-col gap-[13px] rounded-[3px] border border-line bg-surface p-[17px] max-md:p-[13px]"
          onSubmit={submit}
        >
          <div className="grid grid-cols-2 gap-3 max-md:gap-[9px] max-[420px]:grid-cols-1">
            <Field
              label="Material required *"
              name="material"
              placeholder="e.g. rice husk"
              required
            />
            <SelectField
              label="Material category"
              name="category"
              options={categoryOptions}
              translateCategories
            />
          </div>
          <div className="grid grid-cols-2 gap-3 max-md:gap-[9px] max-[420px]:grid-cols-1">
            <Field
              label="Quantity *"
              name="quantity"
              type="number"
              min={0.1}
              step={0.1}
              placeholder="e.g. 5"
              required
            />
            <SelectField label="Unit" name="unit" options={['MT', 'tonnes', 'kg']} />
          </div>
          <div className="grid grid-cols-2 gap-3 max-md:gap-[9px] max-[420px]:grid-cols-1">
            <Field
              label="Target price (৳ / kg)"
              name="price"
              type="number"
              min={1}
              step={0.01}
              placeholder="Optional"
            />
            <Field
              label="Delivery location"
              name="location"
              placeholder="District, Bangladesh"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3 max-md:gap-[9px] max-[420px]:grid-cols-1">
            <Field label="Required condition" name="condition" placeholder="e.g. dry, sorted" />
            <Field label="Delivery date" name="date" type="date" />
          </div>
          <Field
            label="Additional requirements"
            name="notes"
            as="textarea"
            placeholder="Share schedule, collection, or other details"
          />
          <p className="-mt-1 min-h-0 text-[10px] text-danger">{error}</p>
          <Button type="submit" className="self-start" disabled={submitting}>
            {submitting ? 'Posting…' : 'Post requirement'} <ArrowRight size={16} />
          </Button>
          <p className="text-[9px] leading-[1.5] text-subtle">
            Suppliers can view active requirements and contact your business directly.
          </p>
        </form>
      )}
    </>
  )
}
