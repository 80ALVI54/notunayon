import type { BuyerRequest, Listing, MatchResult } from '../types/index.ts'

export const matchWeights = {
  material: 0.35,
  location: 0.25,
  quantity: 0.2,
  price: 0.15,
  condition: 0.05,
} as const

type MatchFactor = keyof typeof matchWeights

// A sourcing profile comes from a real buyer request. Nothing is hardcoded.
export interface SourcingProfile {
  material: string
  category?: string
  quantityKg?: number
  maxPricePerKg?: number
  location?: string
  condition?: string
}

export function parseQuantityKg(text: string | undefined): number | undefined {
  const match = /([\d.]+)\s*(mt|tonnes?|tons?|kg|bags?)?/i.exec(text || '')
  if (!match) return undefined
  const amount = Number(match[1])
  if (!Number.isFinite(amount) || amount <= 0) return undefined
  const unit = (match[2] || 'kg').toLowerCase()
  if (unit.startsWith('mt') || unit.startsWith('tonne') || unit.startsWith('ton')) return amount * 1000
  if (unit.startsWith('bag')) return amount * 50
  return amount
}

export function profileFromRequest(request: BuyerRequest): SourcingProfile {
  const quantityKg = parseQuantityKg(request.quantity)
  const maxPricePerKg =
    typeof request.target_price === 'number' && request.target_price > 0 ? request.target_price : undefined
  return {
    material: request.material,
    category: request.category || undefined,
    quantityKg,
    maxPricePerKg,
    location: request.location || undefined,
    condition: request.condition && request.condition !== 'Flexible' ? request.condition : undefined,
  }
}

export function calculateMatches(listings: Listing[], profile: SourcingProfile): MatchResult[] {
  const materialTerms = profile.material
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word.length > 2)
  const targetKg = profile.quantityKg

  return listings
    .filter((listing) => {
      if (listing.paused || listing.status === 'removed') return false
      const name = listing.name.toLowerCase()
      const exactMaterial = materialTerms.length > 0 && materialTerms.every((term) => name.includes(term))
      const categoryMatch = Boolean(profile.category) && listing.category === profile.category
      if (exactMaterial || categoryMatch) return true
      return materialTerms.length === 0 && !profile.category
    })
    .map((listing) => {
      const name = listing.name.toLowerCase()
      const exactMaterial = materialTerms.length > 0 && materialTerms.every((term) => name.includes(term))
      const categoryMatch = Boolean(profile.category) && listing.category === profile.category
      const requestedLocation = profile.location || ''
      const sameLocation =
        requestedLocation !== '' && listing.location.toLowerCase() === requestedLocation.toLowerCase()
      const quantityKg = listing.quantity_kg ?? listing.quantity * 1000
      const pricePerKg = listing.price_per_kg ?? listing.price
      const quantityScore = targetKg
        ? quantityKg >= targetKg
          ? 100
          : Math.round((quantityKg / targetKg) * 100)
        : 70
      const priceScore = profile.maxPricePerKg
        ? pricePerKg <= profile.maxPricePerKg
          ? 100
          : Math.max(0, Math.round(100 - ((pricePerKg - profile.maxPricePerKg) / profile.maxPricePerKg) * 100))
        : 70
      const requestedCondition = profile.condition || ''
      const conditionMatch =
        requestedCondition !== '' &&
        listing.condition.toLowerCase().includes(requestedCondition.toLowerCase().split(/[\s,]+/)[0])
      const scores: Record<MatchFactor, number> = {
        material: exactMaterial ? 100 : categoryMatch ? 75 : 40,
        location: sameLocation ? 100 : 55,
        quantity: quantityScore,
        price: priceScore,
        condition: conditionMatch ? 100 : profile.condition ? 60 : 70,
      }
      const score = Math.round(
        (Object.entries(matchWeights) as Array<[MatchFactor, number]>).reduce(
          (total, [factor, weight]) => total + scores[factor] * weight,
          0,
        ),
      )
      const reasons = [
        exactMaterial
          ? 'Exact material match'
          : categoryMatch
            ? 'Same category as your request'
            : 'Related material',
        sameLocation ? 'Same delivery area' : 'Other delivery area',
        targetKg
          ? quantityKg >= targetKg
            ? 'Available quantity fits your request'
            : 'Available quantity is below your request'
          : 'Quantity to confirm',
        profile.maxPricePerKg
          ? priceScore === 100
            ? 'Within target price'
            : 'Price needs discussion'
          : 'Price to discuss',
        profile.condition
          ? conditionMatch
            ? 'Condition matches your request'
            : 'Condition to confirm'
          : 'Condition to confirm',
      ]
      return { listing, proximity: sameLocation ? 'Same area' : listing.location, score, reasons }
    })
    .sort((a, b) => b.score - a.score)
}
