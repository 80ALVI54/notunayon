import type { BuyerRequest, Offer, SeedUser, TransactionRecord } from '../types/index.ts'

export const requestsSeed: BuyerRequest[] = [
  { id: 'req-01', material: 'Rice Husk', category: 'Rice by-products', quantity: '10 MT / month', location: 'Gazipur', budget: '৳7–9 / kg', buyer: 'EcoBoard Bangladesh', date: '2 hours ago', condition: 'Dry, consistent supply' },
  { id: 'req-02', material: 'Composted Cattle Manure', category: 'Animal manure', quantity: '3 MT', location: 'Dhaka', budget: 'Negotiable', buyer: 'Mrittika Organics', date: 'Yesterday', condition: 'Composted, covered transport' },
  { id: 'req-03', material: 'Rice Straw', category: 'Crop residues', quantity: '5 MT', location: 'Rangpur', budget: '৳5–7 / kg', buyer: 'GreenFlame Bioenergy', date: '1 day ago', condition: 'Baled and field-dry' },
  { id: 'req-04', material: 'Poultry Litter', category: 'Poultry waste', quantity: '2 MT / month', location: 'Mymensingh', budget: 'Negotiable', buyer: 'Shobuj Krishi Inputs', date: '3 days ago', condition: 'Dried, recent collection' },
  { id: 'req-05', material: 'Coconut Husk', category: 'Coconut by-products', quantity: '1 MT', location: 'Jashore', budget: 'Up to ৳16 / kg', buyer: 'Natural Fibre Studio', date: '4 days ago', condition: 'Sorted, no synthetic material' },
  { id: 'req-06', material: 'Maize Stover', category: 'Crop residues', quantity: '8 MT', location: 'Bogura', budget: 'Negotiable', buyer: 'Prakriti Feed Partners', date: '5 days ago', condition: 'Chopped, dry preferred' },
]

export const offersSeed: Offer[] = [
  { id: 'OFF-2401', buyer: 'Mrittika Organics', material: 'Rice Husk', price: 7.5, quantity: '1 MT', message: 'Can collect this week. Is the material stored under cover?', date: 'Today', status: 'Pending' },
  { id: 'OFF-2396', buyer: 'GreenFlame Bioenergy', material: 'Rice Straw', price: 6, quantity: '2 MT', message: 'We can arrange a truck from Dinajpur.', date: 'Yesterday', status: 'Pending' },
  { id: 'OFF-2388', buyer: 'Shobuj Krishi Inputs', material: 'Cattle Manure', price: 5, quantity: '500 kg', message: 'Please share a convenient pickup window.', date: '2 days ago', status: 'Accepted' },
  { id: 'OFF-2381', buyer: 'EcoBoard Bangladesh', material: 'Rice Husk', price: 8, quantity: '3 MT', message: 'Looking for a recurring monthly supplier.', date: '3 days ago', status: 'Countered' },
  { id: 'OFF-2376', buyer: 'Prakriti Feed Partners', material: 'Wheat Straw', price: 6.5, quantity: '1 MT', message: 'Can you share a batch inspection photo before confirming?', date: '5 days ago', status: 'Pending' },
  { id: 'OFF-2364', buyer: 'North Bengal Compost', material: 'Poultry Litter', price: 11, quantity: '1 MT', message: 'We can collect directly from the farm.', date: '1 week ago', status: 'Rejected' },
]

export const transactionsSeed: TransactionRecord[] = [
  { id: 'NT-2026-041', buyer: 'Mrittika Organics', material: 'Rice Husk', quantity: '1 MT', amount: '৳7,500', date: '18 Nov 2026', status: 'Completed' },
  { id: 'NT-2026-039', buyer: 'GreenFlame Bioenergy', material: 'Rice Straw', quantity: '2 MT', amount: '৳12,000', date: '12 Nov 2026', status: 'In progress' },
  { id: 'NT-2026-034', buyer: 'Shobuj Krishi Inputs', material: 'Cattle Manure', quantity: '500 kg', amount: '৳2,500', date: '06 Nov 2026', status: 'Completed' },
  { id: 'NT-2026-028', buyer: 'EcoBoard Bangladesh', material: 'Rice Husk', quantity: '3 MT', amount: '৳24,000', date: '28 Oct 2026', status: 'Completed' },
  { id: 'NT-2026-021', buyer: 'Prakriti Feed Partners', material: 'Wheat Straw', quantity: '1 MT', amount: '৳6,500', date: '19 Oct 2026', status: 'Completed' },
]

export const usersSeed: SeedUser[] = [
  { name: 'Padma Agro Mills', type: 'Seller', location: 'Rajshahi', status: 'Verified' },
  { name: 'Mrittika Organics', type: 'Buyer', location: 'Dhaka', status: 'Active' },
  { name: 'Green Pasture Dairy', type: 'Seller', location: 'Bogura', status: 'Pending review' },
  { name: 'EcoBoard Bangladesh', type: 'Buyer', location: 'Gazipur', status: 'Active' },
]

export const categories: string[] = [
  'Animal manure',
  'Poultry waste',
  'Rice by-products',
  'Crop residues',
  'Coconut by-products',
  'Other agricultural residues',
]

export const locations: string[] = [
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
