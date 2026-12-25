import type { TFunction } from 'i18next'

export const photo = (id: string, width = 900): string =>
  id.startsWith('/') || id.startsWith('http') || id.startsWith('blob:') || id.startsWith('data:')
    ? id
    : `https://images.unsplash.com/${id.startsWith('photo-') ? id : `photo-${id}`}?auto=format&fit=crop&w=${width}&q=82`

interface MarketplaceLabelOptions {
  type?: 'product' | 'category'
  id?: string
  fixed?: boolean
}

export function marketplaceLabel(
  t: TFunction,
  value: string,
  { type = 'product' }: MarketplaceLabelOptions = {},
): string {
  if (type === 'category') return t(`marketplace.categories.${value}`, { defaultValue: value })
  return t(`marketplace.products.${value}`, { defaultValue: value })
}
