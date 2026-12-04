import type { BuyerRequest, Listing, Offer, SeedUser, TransactionRecord } from '../types/index.ts'

export const listingsSeed: Listing[] = [
  { id: 'rice-husk-rajshahi', name: 'Rice Husk', category: 'Rice by-products', price: 8.5, unit: 'kg', quantity: 1.5, quantityUnit: 'MT', seller: 'Barendra Auto Rice Mills', location: 'Rajshahi', condition: 'Dry, mill-fresh', availability: 'Available now', frequency: 'Weekly', minimum: 100, description: 'Clean parboiled rice husk (<11% moisture) collected directly from our milling line in Godagari. Packed in 40 kg PP sacks under a covered shed with pickup loading access.', image: '/products/rice-husk.jpg', color: '#b98a46', tags: ['Biomass', 'Rice mill'] },
  { id: 'cattle-manure-bogura', name: 'Cattle Manure', category: 'Animal manure', price: 4.5, unit: 'kg', quantity: 0.8, quantityUnit: 'MT', seller: 'Karatoa Dairy & Agro', location: 'Bogura', condition: 'Composted', availability: 'Available now', frequency: 'Monthly', minimum: 100, description: 'Farm-collected cattle manure cured for 45 days in shaded windrows. Low odor, sieved, and ready for organic fertilizer blending or nursery potting.', image: '/products/cattle-manure.jpg', color: '#74553b', tags: ['Compost input', 'Farm sourced'] },
  { id: 'poultry-litter-rangpur', name: 'Poultry Litter', category: 'Poultry waste', price: 11.5, unit: 'kg', quantity: 1, quantityUnit: 'MT', seller: 'Teesta Layer & Poultry', location: 'Rangpur', condition: 'Sun-dried', availability: 'Available this week', frequency: 'Bi-weekly', minimum: 100, description: 'Sun-dried layer litter with rice-hull bedding from a local shed. Samples can be inspected at the Pirgachha collection yard before pickup.', image: '/products/poultry-litter.jpg', color: '#9a6f45', tags: ['Dried', 'Farm sourced'] },
  { id: 'rice-straw-dinajpur', name: 'Rice Straw', category: 'Crop residues', price: 6.2, unit: 'kg', quantity: 1.2, quantityUnit: 'MT', seller: 'Dinajpur Krishok Samity', location: 'Dinajpur', condition: 'Baled, field-dry', availability: 'Harvest season', frequency: 'Seasonal', minimum: 150, description: 'Tightly bound Aman harvest rice straw in ~22 kg bales stored off the ground. Suitable for mushroom substrate, cattle roughage, or briquette feedstock.', image: '/products/rice-straw.jpg', color: '#b7a05c', tags: ['Baled', 'Seasonal'] },
  { id: 'coconut-husk-jashore', name: 'Coconut Husk', category: 'Coconut by-products', price: 16.5, unit: 'kg', quantity: 0.6, quantityUnit: 'MT', seller: 'Rupsha Coir & Fibre', location: 'Jashore', condition: 'Raw, sorted', availability: 'Available now', frequency: 'Monthly', minimum: 50, description: 'Sorted mature coconut husks free of plastic or synthetic twine, separated for cocopeat processing and coir fiber extraction.', image: '/products/coconut-husk.jpg', color: '#94704a', tags: ['Fibre', 'Sorted'] },
  { id: 'wheat-straw-natore', name: 'Wheat Straw', category: 'Crop residues', price: 7.5, unit: 'kg', quantity: 0.75, quantityUnit: 'MT', seller: 'Chalan Beel Grain Co-op', location: 'Natore', condition: 'Dry, loose', availability: 'Available now', frequency: 'Seasonal', minimum: 100, description: 'Dry, golden wheat straw stored in a tin-roofed farm godown near Singra. Direct loading onto pickups or mini-trucks.', image: '/products/wheat-straw.jpg', color: '#b8a564', tags: ['Dry', 'Farm sourced'] },
  { id: 'rice-bran-gazipur', name: 'Rice Bran', category: 'Rice by-products', price: 23.5, unit: 'kg', quantity: 2, quantityUnit: 'MT', seller: 'Sitalakhya Rice & Bran', location: 'Gazipur', condition: 'Freshly milled', availability: 'Available now', frequency: 'Weekly', minimum: 100, description: 'Freshly polished rice bran in 50 kg stitched bags from our Sreepur mill. Regular weekly batches for aquaculture and poultry feed.', image: '/products/rice-bran.jpg', color: '#b18f55', tags: ['Rice mill', 'Regular supply'] },
  { id: 'maize-stover-mymensingh', name: 'Maize Stover', category: 'Crop residues', price: 6.5, unit: 'kg', quantity: 1.5, quantityUnit: 'MT', seller: 'Brahmaputra Maize Growers', location: 'Mymensingh', condition: 'Field-dry, chopped', availability: 'Available this week', frequency: 'Seasonal', minimum: 150, description: 'Chaffed, field-dried maize stalks and leaves piled beside the Trisal highway feeder road for rapid pickup.', image: '/products/maize-stover.jpg', color: '#928243', tags: ['Chopped', 'Field collected'] },
  { id: 'fish-byproduct-cumilla', name: 'Fish Processing By-product', category: 'Other agricultural residues', price: 10.5, unit: 'kg', quantity: 0.5, quantityUnit: 'MT', seller: 'Daudkandi Fisheries & Cold', location: 'Cumilla', condition: 'Fresh, covered bins', availability: 'By arrangement', frequency: 'Weekly', minimum: 50, description: 'Clean freshwater fish trimmings, scales, and viscera collected daily in food-grade sealed drums for fishmeal or amino-acid fertilizer processing.', image: '/products/fish-byproduct.jpg', color: '#71817a', tags: ['By arrangement', 'Processing'] },
  { id: 'mustard-stalk-jashore', name: 'Mustard Stalk', category: 'Crop residues', price: 4.2, unit: 'kg', quantity: 1, quantityUnit: 'MT', seller: 'Jashore Krishi Somobay', location: 'Jashore', condition: 'Air-dried', availability: 'Harvest season', frequency: 'Seasonal', minimum: 150, description: 'Bundled, air-dried mustard stalks from post-threshing fields in Jhikargachha. High calorific biomass fuel for small boilers.', image: '/products/mustard-stalk.jpg', color: '#9c9150', tags: ['Air-dried', 'Seasonal'] },
  { id: 'sugarcane-bagasse-kushtia', name: 'Sugarcane Bagasse', category: 'Other agricultural residues', price: 5.5, unit: 'kg', quantity: 2.5, quantityUnit: 'MT', seller: 'Kushtia Cane & Bagasse', location: 'Kushtia', condition: 'Moist, fresh', availability: 'Available now', frequency: 'Weekly', minimum: 250, description: 'Crushed sugarcane bagasse from local gur and milling units. Suitable for boilers, pulp molding, and mushroom compost.', image: '/products/sugarcane-bagasse.jpg', color: '#857c54', tags: ['Processing', 'Bulk'] },
  { id: 'paddy-straw-bogura', name: 'Paddy Straw', category: 'Crop residues', price: 5.8, unit: 'kg', quantity: 1.8, quantityUnit: 'MT', seller: 'Shibganj Agro Cooperative', location: 'Bogura', condition: 'Baled, dry', availability: 'Available now', frequency: 'Seasonal', minimum: 150, description: 'Uniformly baled paddy straw kept on bamboo pallets to prevent ground moisture. Weighbridge receipt provided on dispatch.', image: '/products/paddy-straw.jpg', color: '#ad995b', tags: ['Baled', 'Farm sourced'] },
  { id: 'rice-straw-rangpur', name: 'Rice Straw', category: 'Crop residues', price: 6.4, unit: 'kg', quantity: 1, quantityUnit: 'MT', seller: 'Rangpur Harvest Samity', location: 'Rangpur', condition: 'Baled, dry', availability: 'Available now', frequency: 'Seasonal', minimum: 150, description: 'Clean Boro/Aman rice straw bales stored in Mithapukur. Easy pickup loading bay available.', image: '/products/rice-straw-2.jpg', color: '#a8985a', tags: ['Baled', 'Seasonal'] },
  { id: 'poultry-litter-gaibandha', name: 'Poultry Litter', category: 'Poultry waste', price: 11, unit: 'kg', quantity: 1.2, quantityUnit: 'MT', seller: 'Gaibandha Poultry Hub', location: 'Rangpur', condition: 'Dry, farm-collected', availability: 'Available this week', frequency: 'Monthly', minimum: 150, description: 'Dry broiler litter bagged in 50 kg sacks near Gobindaganj. Ready for biogas digesters or vermicompost producers.', image: '/products/poultry-litter-2.jpg', color: '#98714c', tags: ['Farm sourced', 'Bulk'] },
]

export const requestsSeed: BuyerRequest[] = [
  { id: 'req-01', material: 'Rice Husk', category: 'Rice by-products', quantity: '1.5 MT / month', location: 'Gazipur', budget: '৳7.5–9 / kg', buyer: 'EcoBoard Particle Ltd.', date: '2 hours ago', condition: 'Dry (<12% moisture), consistent supply', deliveryDate: '2026-12-12', requirements: 'Prefer 40–50 kg PP bags; factory gate weighbridge at Konabari.' },
  { id: 'req-02', material: 'Composted Cattle Manure', category: 'Animal manure', quantity: '800 kg', location: 'Dhaka', budget: '৳4–5.5 / kg', buyer: 'Mrittika Organic Compost', date: 'Yesterday', condition: 'Composted, covered transport', deliveryDate: '2026-12-10', requirements: 'Must be free of glass/plastic; tarpaulin-covered pickup required.' },
  { id: 'req-03', material: 'Rice Straw', category: 'Crop residues', quantity: '1 MT', location: 'Rangpur', budget: '৳5.5–6.8 / kg', buyer: 'GreenFlame Briquette Ltd.', date: '1 day ago', condition: 'Baled and field-dry', deliveryDate: '2026-12-15', requirements: '20–25 kg tight bales for hammer-mill shredding.' },
  { id: 'req-04', material: 'Poultry Litter', category: 'Poultry waste', quantity: '500 kg / month', location: 'Mymensingh', budget: '৳10–12 / kg', buyer: 'Shobuj Krishi Bio-Inputs', date: '3 days ago', condition: 'Sun-dried, recent collection', deliveryDate: '2026-12-18', requirements: 'Low sawdust mix preferred for vermicompost beds.' },
  { id: 'req-05', material: 'Coconut Husk', category: 'Coconut by-products', quantity: '400 kg', location: 'Jashore', budget: 'Up to ৳17 / kg', buyer: 'Khulna Coir & Matting', date: '4 days ago', condition: 'Sorted, no synthetic material', deliveryDate: '2026-12-20', requirements: 'Whole mature husks; can arrange own pickup van.' },
  { id: 'req-06', material: 'Maize Stover', category: 'Crop residues', quantity: '1.2 MT', location: 'Bogura', budget: '৳6–7 / kg', buyer: 'Prakriti Cattle Feed Mill', date: '5 days ago', condition: 'Chopped, dry (<14% moisture)', deliveryDate: '2026-12-22', requirements: 'Zero visible mold; sample bag check prior to loading.' },
]

export const offersSeed: Offer[] = [
  { id: 'OFF-2401', buyer: 'Mrittika Organic Compost', material: 'Rice Husk', price: 8.2, quantity: '500 kg', message: 'Can send a pickup van Thursday morning. Payment via bank transfer on weighbridge slip.', date: 'Today, 10:15 AM', status: 'Pending' },
  { id: 'OFF-2396', buyer: 'GreenFlame Briquette Ltd.', material: 'Rice Straw', price: 6, quantity: '600 kg', message: 'We have a pickup returning from Dinajpur tomorrow and can load ~27 bales.', date: 'Yesterday', status: 'Pending' },
  { id: 'OFF-2388', buyer: 'Shobuj Krishi Bio-Inputs', material: 'Cattle Manure', price: 4.5, quantity: '400 kg', message: 'Confirmed moisture looks good. Please share Friday loading window.', date: '2 days ago', status: 'Accepted' },
  { id: 'OFF-2381', buyer: 'EcoBoard Particle Ltd.', material: 'Rice Husk', price: 8.5, quantity: '600 kg', message: 'Interested in a weekly 600 kg pilot batch if price holds at ৳8.5/kg.', date: '3 days ago', status: 'Countered' },
  { id: 'OFF-2376', buyer: 'Prakriti Cattle Feed Mill', material: 'Wheat Straw', price: 7, quantity: '300 kg', message: 'Could you share two photos of the shed stack before we dispatch our pickup?', date: '5 days ago', status: 'Pending' },
  { id: 'OFF-2364', buyer: 'North Bengal Bio-Fertilizer', material: 'Poultry Litter', price: 10.8, quantity: '250 kg', message: 'Offer for 5 bags (50 kg each) ex-farm pickup.', date: '1 week ago', status: 'Rejected' },
]

export const transactionsSeed: TransactionRecord[] = [
  { id: 'NT-2026-041', buyer: 'Mrittika Organic Compost', seller: 'Barendra Auto Rice Mills', material: 'Rice Husk', quantity: '500 kg', amount: '৳4,100', date: '02 Dec 2026', status: 'Completed' },
  { id: 'NT-2026-039', buyer: 'GreenFlame Briquette Ltd.', seller: 'Dinajpur Krishok Samity', material: 'Rice Straw', quantity: '600 kg', amount: '৳3,600', date: '27 Nov 2026', status: 'In progress' },
  { id: 'NT-2026-034', buyer: 'Shobuj Krishi Bio-Inputs', seller: 'Karatoa Dairy & Agro', material: 'Cattle Manure', quantity: '400 kg', amount: '৳1,800', date: '19 Nov 2026', status: 'Completed' },
  { id: 'NT-2026-028', buyer: 'EcoBoard Particle Ltd.', seller: 'Barendra Auto Rice Mills', material: 'Rice Husk', quantity: '600 kg', amount: '৳5,100', date: '11 Nov 2026', status: 'Completed' },
  { id: 'NT-2026-021', buyer: 'Prakriti Cattle Feed Mill', seller: 'Chalan Beel Grain Co-op', material: 'Wheat Straw', quantity: '300 kg', amount: '৳2,100', date: '04 Nov 2026', status: 'Completed' },
]

export const usersSeed: SeedUser[] = [
  { name: 'Barendra Auto Rice Mills', type: 'Seller', location: 'Rajshahi', status: 'Verified' },
  { name: 'Mrittika Organic Compost', type: 'Buyer', location: 'Dhaka', status: 'Active' },
  { name: 'Karatoa Dairy & Agro', type: 'Seller', location: 'Bogura', status: 'Pending review' },
  { name: 'EcoBoard Particle Ltd.', type: 'Buyer', location: 'Gazipur', status: 'Active' },
  { name: 'Teesta Layer & Poultry', type: 'Seller', location: 'Rangpur', status: 'Verified' },
  { name: 'GreenFlame Briquette Ltd.', type: 'Buyer', location: 'Rangpur', status: 'Active' },
  { name: 'Daudkandi Fisheries & Cold', type: 'Seller', location: 'Cumilla', status: 'Pending review' },
  { name: 'Rupsha Coir & Fibre', type: 'Seller', location: 'Jashore', status: 'Pending review' },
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

export const recommendationsSeed: Array<{ listingId: string }> = [
  { listingId: 'rice-husk-rajshahi' },
  { listingId: 'rice-bran-gazipur' },
  { listingId: 'rice-straw-dinajpur' },
  { listingId: 'paddy-straw-bogura' },
]
