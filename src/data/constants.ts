export const LOCATIONS: string[] = [
  'Rajshahi',
  'Bogura',
  'Rangpur',
  'Dinajpur',
  'Mymensingh',
  'Gazipur',
  'Cumilla',
  'Jashore',
  'Natore',
  'Dhaka',
  'Kushtia',
]

export const DEFAULT_CATEGORY_PHOTO: Record<string, string> = {
  'Animal manure': '/products/cattle-manure.jpg',
  'Poultry waste': '/products/poultry-litter.jpg',
  'Rice by-products': '/products/rice-husk.jpg',
  'Crop residues': '/products/rice-straw.jpg',
  'Coconut by-products': '/products/coconut-husk.jpg',
  'Other agricultural residues': '/products/sugarcane-bagasse.jpg',
}

export const dashboardPathFor = (role: string): string => {
  if (role === 'admin') return '/admin'
  if (role === 'seller') return '/seller-dashboard'
  if (role === 'buyer') return '/buyer-dashboard'
  return '/login'
}
