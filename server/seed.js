import crypto from 'node:crypto'
import { config } from './config.js'
import { migrate, nowIso, openDatabase, transaction } from './db.js'
import { hashPassword } from './auth.js'
import { setSetting } from './utils.js'

const CATEGORIES = [
  'Animal manure',
  'Poultry waste',
  'Rice by-products',
  'Crop residues',
  'Coconut by-products',
  'Other agricultural residues',
]

const SELLERS = [
  ['Barendra Auto Rice Mills', 'Rajshahi', 'Rice milling', 'barendra-rice'],
  ['Karatoa Dairy & Agro', 'Bogura', 'Dairy and compost', 'karatoa-dairy'],
  ['Teesta Layer & Poultry', 'Rangpur', 'Poultry farming', 'teesta-poultry'],
  ['Dinajpur Krishok Samity', 'Dinajpur', 'Farmer cooperative', 'dinajpur-krishok'],
  ['Rupsha Coir & Fibre', 'Jashore', 'Coir processing', 'rupsha-coir'],
  ['Chalan Beel Grain Co-op', 'Natore', 'Grain cooperative', 'chalan-beel'],
  ['Sitalakhya Rice & Bran', 'Gazipur', 'Rice milling', 'sitalakhya-rice'],
  ['Brahmaputra Maize Growers', 'Mymensingh', 'Maize farming', 'brahmaputra-maize'],
  ['Daudkandi Fisheries & Cold', 'Cumilla', 'Fish processing', 'daudkandi-fisheries'],
  ['Jashore Krishi Somobay', 'Jashore', 'Farmer cooperative', 'jashore-krishi'],
  ['Kushtia Cane & Bagasse', 'Kushtia', 'Sugarcane milling', 'kushtia-cane'],
  ['Shibganj Agro Cooperative', 'Bogura', 'Farmer cooperative', 'shibganj-agro'],
  ['Rangpur Harvest Samity', 'Rangpur', 'Farmer cooperative', 'rangpur-harvest'],
  ['Gaibandha Poultry Hub', 'Rangpur', 'Poultry farming', 'gaibandha-poultry'],
]

const BUYERS = [
  ['EcoBoard Particle Ltd.', 'Gazipur', 'Particle board manufacturing', 'eco-board'],
  ['Mrittika Organic Compost', 'Dhaka', 'Organic compost', 'mrittika'],
  ['GreenFlame Briquette Ltd.', 'Rangpur', 'Biomass briquette', 'greenflame'],
  ['Shobuj Krishi Bio-Inputs', 'Mymensingh', 'Bio-inputs', 'shobuj-krishi'],
  ['Khulna Coir & Matting', 'Jashore', 'Coir products', 'khulna-coir'],
  ['Prakriti Cattle Feed Mill', 'Bogura', 'Cattle feed', 'prakriti-feed'],
]

const LISTINGS = [
  ['rice-husk-rajshahi', 'Rice Husk', 'Rice by-products', 8.5, 'kg', 1.5, 'MT', 0, 'Rajshahi', 'Dry, mill-fresh', 'Available now', 'Weekly', 100, 'Clean parboiled rice husk (<11% moisture) collected directly from our milling line in Godagari. Packed in 40 kg PP sacks under a covered shed with pickup loading access.', '/products/rice-husk.jpg', '#b98a46', ['Biomass', 'Rice mill']],
  ['cattle-manure-bogura', 'Cattle Manure', 'Animal manure', 4.5, 'kg', 0.8, 'MT', 1, 'Bogura', 'Composted', 'Available now', 'Monthly', 100, 'Farm-collected cattle manure cured for 45 days in shaded windrows. Low odor, sieved, and ready for organic fertilizer blending or nursery potting.', '/products/cattle-manure.jpg', '#74553b', ['Compost input', 'Farm sourced']],
  ['poultry-litter-rangpur', 'Poultry Litter', 'Poultry waste', 11.5, 'kg', 1, 'MT', 2, 'Rangpur', 'Sun-dried', 'Available this week', 'Bi-weekly', 100, 'Sun-dried layer litter with rice-hull bedding from a local shed. Samples can be inspected at the Pirgachha collection yard before pickup.', '/products/poultry-litter.jpg', '#9a6f45', ['Dried', 'Farm sourced']],
  ['rice-straw-dinajpur', 'Rice Straw', 'Crop residues', 6.2, 'kg', 1.2, 'MT', 3, 'Dinajpur', 'Baled, field-dry', 'Harvest season', 'Seasonal', 150, 'Tightly bound Aman harvest rice straw in ~22 kg bales stored off the ground. Suitable for mushroom substrate, cattle roughage, or briquette feedstock.', '/products/rice-straw.jpg', '#b7a05c', ['Baled', 'Seasonal']],
  ['coconut-husk-jashore', 'Coconut Husk', 'Coconut by-products', 16.5, 'kg', 0.6, 'MT', 4, 'Jashore', 'Raw, sorted', 'Available now', 'Monthly', 50, 'Sorted mature coconut husks free of plastic or synthetic twine, separated for cocopeat processing and coir fiber extraction.', '/products/coconut-husk.jpg', '#94704a', ['Fibre', 'Sorted']],
  ['wheat-straw-natore', 'Wheat Straw', 'Crop residues', 7.5, 'kg', 0.75, 'MT', 5, 'Natore', 'Dry, loose', 'Available now', 'Seasonal', 100, 'Dry, golden wheat straw stored in a tin-roofed farm godown near Singra. Direct loading onto pickups or mini-trucks.', '/products/wheat-straw.jpg', '#b8a564', ['Dry', 'Farm sourced']],
  ['rice-bran-gazipur', 'Rice Bran', 'Rice by-products', 23.5, 'kg', 2, 'MT', 6, 'Gazipur', 'Freshly milled', 'Available now', 'Weekly', 100, 'Freshly polished rice bran in 50 kg stitched bags from our Sreepur mill. Regular weekly batches for aquaculture and poultry feed.', '/products/rice-bran.jpg', '#b18f55', ['Rice mill', 'Regular supply']],
  ['maize-stover-mymensingh', 'Maize Stover', 'Crop residues', 6.5, 'kg', 1.5, 'MT', 7, 'Mymensingh', 'Field-dry, chopped', 'Available this week', 'Seasonal', 150, 'Chaffed, field-dried maize stalks and leaves piled beside the Trisal highway feeder road for rapid pickup.', '/products/maize-stover.jpg', '#928243', ['Chopped', 'Field collected']],
  ['fish-byproduct-cumilla', 'Fish Processing By-product', 'Other agricultural residues', 10.5, 'kg', 0.5, 'MT', 8, 'Cumilla', 'Fresh, covered bins', 'By arrangement', 'Weekly', 50, 'Clean freshwater fish trimmings, scales, and viscera collected daily in food-grade sealed drums for fishmeal or amino-acid fertilizer processing.', '/products/fish-byproduct.jpg', '#71817a', ['By arrangement', 'Processing']],
  ['mustard-stalk-jashore', 'Mustard Stalk', 'Crop residues', 4.2, 'kg', 1, 'MT', 9, 'Jashore', 'Air-dried', 'Harvest season', 'Seasonal', 150, 'Bundled, air-dried mustard stalks from post-threshing fields in Jhikargachha. High calorific biomass fuel for small boilers.', '/products/mustard-stalk.jpg', '#9c9150', ['Air-dried', 'Seasonal']],
  ['sugarcane-bagasse-kushtia', 'Sugarcane Bagasse', 'Other agricultural residues', 5.5, 'kg', 2.5, 'MT', 10, 'Kushtia', 'Moist, fresh', 'Available now', 'Weekly', 250, 'Crushed sugarcane bagasse from local gur and milling units. Suitable for boilers, pulp molding, and mushroom compost.', '/products/sugarcane-bagasse.jpg', '#857c54', ['Processing', 'Bulk']],
  ['paddy-straw-bogura', 'Paddy Straw', 'Crop residues', 5.8, 'kg', 1.8, 'MT', 11, 'Bogura', 'Baled, dry', 'Available now', 'Seasonal', 150, 'Uniformly baled paddy straw kept on bamboo pallets to prevent ground moisture. Weighbridge receipt provided on dispatch.', '/products/paddy-straw.jpg', '#ad995b', ['Baled', 'Farm sourced']],
  ['rice-straw-rangpur', 'Rice Straw', 'Crop residues', 6.4, 'kg', 1, 'MT', 12, 'Rangpur', 'Baled, dry', 'Available now', 'Seasonal', 150, 'Clean Boro/Aman rice straw bales stored in Mithapukur. Easy pickup loading bay available.', '/products/rice-straw-2.jpg', '#a8985a', ['Baled', 'Seasonal']],
  ['poultry-litter-gaibandha', 'Poultry Litter', 'Poultry waste', 11, 'kg', 1.2, 'MT', 13, 'Rangpur', 'Dry, farm-collected', 'Available this week', 'Monthly', 150, 'Dry broiler litter bagged in 50 kg sacks near Gobindaganj. Ready for biogas digesters or vermicompost producers.', '/products/poultry-litter-2.jpg', '#98714c', ['Farm sourced', 'Bulk']],
]

const REQUESTS = [
  ['req-01', 0, 'Rice Husk', 'Rice by-products', '1.5 MT / month', 'Gazipur', '৳7.5–9 / kg', 9, 'Dry (<12% moisture), consistent supply', '2026-12-12', 'Prefer 40–50 kg PP bags; factory gate weighbridge at Konabari.', 2 * 3600 * 1000],
  ['req-02', 1, 'Composted Cattle Manure', 'Animal manure', '800 kg', 'Dhaka', '৳4–5.5 / kg', 5.5, 'Composted, covered transport', '2026-12-10', 'Must be free of glass/plastic; tarpaulin-covered pickup required.', 26 * 3600 * 1000],
  ['req-03', 2, 'Rice Straw', 'Crop residues', '1 MT', 'Rangpur', '৳5.5–6.8 / kg', 6.8, 'Baled and field-dry', '2026-12-15', '20–25 kg tight bales for hammer-mill shredding.', 30 * 3600 * 1000],
  ['req-04', 3, 'Poultry Litter', 'Poultry waste', '500 kg / month', 'Mymensingh', '৳10–12 / kg', 12, 'Sun-dried, recent collection', '2026-12-18', 'Low sawdust mix preferred for vermicompost beds.', 3 * 86400 * 1000],
  ['req-05', 4, 'Coconut Husk', 'Coconut by-products', '400 kg', 'Jashore', 'Up to ৳17 / kg', 17, 'Sorted, no synthetic material', '2026-12-20', 'Whole mature husks; can arrange own pickup van.', 4 * 86400 * 1000],
  ['req-06', 5, 'Maize Stover', 'Crop residues', '1.2 MT', 'Bogura', '৳6–7 / kg', 7, 'Chopped, dry (<14% moisture)', '2026-12-22', 'Zero visible mold; sample bag check prior to loading.', 5 * 86400 * 1000],
]

const ORDERS = [
  ['NT-2026-041', 'rice-husk-rajshahi', 1, 0, 'Rice Husk', 500, 8.2, 4100, 'Completed', '2026-12-02T10:00:00.000Z'],
  ['NT-2026-039', 'rice-straw-dinajpur', 2, 3, 'Rice Straw', 600, 6, 3600, 'In progress', '2026-11-27T10:00:00.000Z'],
  ['NT-2026-034', 'cattle-manure-bogura', 3, 1, 'Cattle Manure', 400, 4.5, 1800, 'Completed', '2026-11-19T10:00:00.000Z'],
  ['NT-2026-028', 'rice-husk-rajshahi', 0, 0, 'Rice Husk', 600, 8.5, 5100, 'Completed', '2026-11-11T10:00:00.000Z'],
  ['NT-2026-021', 'wheat-straw-natore', 5, 5, 'Wheat Straw', 300, 7, 2100, 'Completed', '2026-11-04T10:00:00.000Z'],
]

const OFFERS = [
  ['OFF-2401', 'rice-husk-rajshahi', 1, 8.2, 500, 'Can send a pickup van Thursday morning. Payment via bank transfer on weighbridge slip.', 'Pending', null, null, null, 1 * 3600 * 1000],
  ['OFF-2396', 'rice-straw-dinajpur', 2, 6, 600, 'We have a pickup returning from Dinajpur tomorrow and can load ~27 bales.', 'Pending', null, null, null, 26 * 3600 * 1000],
  ['OFF-2388', 'cattle-manure-bogura', 3, 4.5, 400, 'Confirmed moisture looks good. Please share Friday loading window.', 'Accepted', null, null, 'NT-2026-034', 2 * 86400 * 1000],
  ['OFF-2381', 'rice-husk-rajshahi', 0, 8.5, 600, 'Interested in a weekly 600 kg pilot batch if price holds at ৳8.5/kg.', 'Countered', 9, 'Transport to Gazipur adds cost; ৳9/kg ex-mill is our best rate.', null, 3 * 86400 * 1000],
  ['OFF-2376', 'wheat-straw-natore', 5, 7, 300, 'Could you share two photos of the shed stack before we dispatch our pickup?', 'Pending', null, null, null, 5 * 86400 * 1000],
  ['OFF-2364', 'poultry-litter-rangpur', 1, 10.8, 250, 'Offer for 5 bags (50 kg each) ex-farm pickup.', 'Rejected', null, null, null, 7 * 86400 * 1000],
]

// [buyer index, seller index, from buyer?, listing id, body, age ms]
const MESSAGES = [
  [1, 0, true, 'rice-husk-rajshahi', 'Assalamu alaikum. Is the 1.5 MT dry rice husk lot in Godagari still packed in 40 kg PP bags?', 5 * 3600 * 1000],
  [1, 0, false, 'rice-husk-rajshahi', 'Wa alaikum assalam. Yes, 37 bags are stacked inside the covered mill shed, moisture below 11%.', 4.9 * 3600 * 1000],
  [1, 0, true, 'rice-husk-rajshahi', 'Great — we can send a pickup van Thursday at 8 AM for 500 kg and settle via bank transfer after the weighbridge slip.', 4.8 * 3600 * 1000],
  [2, 3, true, 'rice-straw-dinajpur', 'Hi, what is the average weight per bale for the Dinajpur Aman straw?', 26 * 3600 * 1000],
  [2, 3, false, 'rice-straw-dinajpur', 'Around 22 kg per bale. They were baled field-dry and kept off the ground on bamboo pallets.', 25.8 * 3600 * 1000],
  [3, 1, true, 'cattle-manure-bogura', 'Thank you for accepting our 400 kg composted manure offer. Confirming our covered van arrival on Friday.', 2 * 86400 * 1000],
  [3, 1, false, 'cattle-manure-bogura', 'Noted. Gate loading opens at 7:30 AM — ask for Karim at the Bogura farm office.', 1.95 * 86400 * 1000],
]

function ago(ms) {
  return new Date(Date.now() - ms).toISOString()
}

function randomPassword() {
  return `Nt-${crypto.randomBytes(6).toString('hex')}`
}

export function seedDatabase(db, options = {}) {
  const demo = options.demo !== undefined ? options.demo : config.env !== 'production'
  const quiet = Boolean(options.quiet)
  migrate(db)
  const now = nowIso()

  for (const name of CATEGORIES) {
    db.prepare('INSERT OR IGNORE INTO categories (name, label_bn, created_at) VALUES (?, ?, ?)').run(name, '', now)
  }
  setSetting(db, 'require_seller_verification', config.requireSellerVerificationDefault ? 'true' : 'false')

  let adminPassword = options.adminPassword || process.env.ADMIN_PASSWORD || ''
  const adminEmail = String(options.adminEmail || process.env.ADMIN_EMAIL || 'admin@notunayon.com').toLowerCase()
  const generatedAdminPassword = !adminPassword
  if (generatedAdminPassword) {
    if (config.isProduction && !options.allowGeneratedAdmin) {
      throw new Error('ADMIN_PASSWORD must be set before seeding in production.')
    }
    adminPassword = randomPassword()
  }
  if (adminPassword.length < 8 || !/[A-Za-z]/.test(adminPassword) || !/[0-9]/.test(adminPassword)) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters and include letters and numbers.')
  }

  let admin = db.prepare("SELECT * FROM users WHERE role = 'admin' ORDER BY id LIMIT 1").get()
  let adminCreated = false
  if (!admin) {
    const info = db
      .prepare(
        `INSERT INTO users (role, name, business_name, email, phone, password_hash, status, email_verified, created_at, updated_at)
         VALUES ('admin', ?, 'Notunayon', ?, ?, ?, 'active', 1, ?, ?)`,
      )
      .run(options.adminName || 'Administrator', adminEmail, `admin-${Date.now()}`, hashPassword(adminPassword), now, now)
    admin = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid))
    adminCreated = true
  }

  const hasListings = db.prepare('SELECT COUNT(*) AS count FROM listings').get().count > 0
  let seededDemo = false
  let demoPassword = options.demoPassword || process.env.SEED_DEMO_PASSWORD || randomPassword()

  if (demo && !hasListings) {
    const demoHash = hashPassword(demoPassword)
    transaction(db, () => {
      const categoryIds = Object.fromEntries(
        db.prepare('SELECT id, name FROM categories').all().map((row) => [row.name, row.id]),
      )
      const createAccount = (role, name, location, industry, slug, status, materials = '') => {
        const created = ago((30 + Math.floor(Math.random() * 30)) * 86400 * 1000)
        const info = db
          .prepare(
            `INSERT INTO users (role, name, business_name, email, phone, password_hash, location, industry, materials, status, email_verified, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
          )
          .run(role, name, name, `${slug}@demo.notunayon.com`, `+8801${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`, demoHash, location, industry, materials, status, created, created)
        return Number(info.lastInsertRowid)
      }
      const sellerIds = SELLERS.map(([name, location, industry, slug]) =>
        createAccount('seller', name, location, industry, slug, 'approved', 'Agricultural by-products'),
      )
      const buyerIds = BUYERS.map(([name, location, industry, slug]) =>
        createAccount('buyer', name, location, industry, slug, 'active', ''),
      )

      const insertListing = db.prepare(
        `INSERT INTO listings (id, seller_id, name, category_id, price, unit, quantity_kg, quantity_unit, location, condition, availability, frequency, minimum, description, image, color, negotiable, paused, status, views, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 'active', 0, ?, ?)`,
      )
      const insertTag = db.prepare('INSERT OR IGNORE INTO listing_tags (listing_id, tag) VALUES (?, ?)')
      const insertView = db.prepare('INSERT INTO listing_views (listing_id, viewer_id, viewed_at) VALUES (?, ?, ?)')
      LISTINGS.forEach((row, index) => {
        const [id, name, category, price, unit, quantity, quantityUnit, sellerIndex, location, condition, availability, frequency, minimum, description, image, color, tags] = row
        const factor = quantityUnit === 'kg' ? 1 : 1000
        const created = ago((14 - index) * 86400 * 1000)
        insertListing.run(id, sellerIds[sellerIndex], name, categoryIds[category], price, unit, quantity * factor, quantityUnit, location, condition, availability, frequency, minimum, description, image, color, created, created)
        for (const tag of tags) insertTag.run(id, tag)
        let totalViews = 0
        for (let d = 6; d >= 0; d -= 1) {
          const count = 1 + ((index + d) % 4)
          for (let k = 0; k < count; k += 1) {
            insertView.run(id, null, new Date(Date.now() - d * 86400 * 1000 - k * 3600 * 1000).toISOString())
            totalViews += 1
          }
        }
        db.prepare('UPDATE listings SET views = ? WHERE id = ?').run(totalViews, id)
      })

      const insertRequest = db.prepare(
        `INSERT INTO buyer_requests (id, buyer_id, material, category_id, quantity, location, budget, target_price, condition, delivery_date, requirements, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
      )
      for (const row of REQUESTS) {
        const [id, buyerIndex, material, category, quantity, location, budget, targetPrice, condition, deliveryDate, requirements, age] = row
        const created = ago(age)
        insertRequest.run(id, buyerIds[buyerIndex], material, categoryIds[category], quantity, location, budget, targetPrice, condition, deliveryDate, requirements, created, created)
      }

      const orderIdByNo = new Map()
      const insertOrder = db.prepare(
        `INSERT INTO orders (order_no, listing_id, buyer_id, seller_id, material, quantity_kg, unit_price, total_amount, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      for (const row of ORDERS) {
        const [orderNo, listingId, buyerIndex, sellerIndex, material, quantityKg, unitPrice, total, status, createdAt] = row
        const info = insertOrder.run(orderNo, listingId, buyerIds[buyerIndex], sellerIds[sellerIndex], material, quantityKg, unitPrice, total, status, createdAt, createdAt)
        orderIdByNo.set(orderNo, Number(info.lastInsertRowid))
      }

      const insertOffer = db.prepare(
        `INSERT INTO offers (id, listing_id, buyer_id, seller_id, material, price, quantity_kg, message, status, counter_price, counter_message, order_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      const listingById = Object.fromEntries(LISTINGS.map((row) => [row[0], row]))
      for (const row of OFFERS) {
        const [id, listingId, buyerIndex, price, quantityKg, message, status, counterPrice, counterMessage, orderNo, age] = row
        const listing = listingById[listingId]
        const created = ago(age)
        insertOffer.run(id, listingId, buyerIds[buyerIndex], sellerIds[listing[7]], listing[1], price, quantityKg, message, status, counterPrice, counterMessage, orderNo ? orderIdByNo.get(orderNo) : null, created, created)
      }
      db.prepare("UPDATE offers SET order_id = ? WHERE id = 'OFF-2388'").run(orderIdByNo.get('NT-2026-034') || null)

      const insertMessage = db.prepare('INSERT INTO messages (sender_id, recipient_id, listing_id, body, read_at, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      for (const [buyerIndex, sellerIndex, fromBuyer, listingId, body, age] of MESSAGES) {
        const created = ago(age)
        const sender = fromBuyer ? buyerIds[buyerIndex] : sellerIds[sellerIndex]
        const recipient = fromBuyer ? sellerIds[sellerIndex] : buyerIds[buyerIndex]
        insertMessage.run(sender, recipient, listingId, body, created, created)
      }

      db.prepare('INSERT OR IGNORE INTO saved_listings (user_id, listing_id, created_at) VALUES (?, ?, ?)').run(buyerIds[1], 'rice-husk-rajshahi', now)
      db.prepare('INSERT OR IGNORE INTO saved_listings (user_id, listing_id, created_at) VALUES (?, ?, ?)').run(buyerIds[1], 'rice-bran-gazipur', now)
    })
    seededDemo = true
  }

  if (!quiet) {
    if (adminCreated) console.log(`Admin account: ${admin.email} (password ${generatedAdminPassword ? 'generated — see below' : 'from ADMIN_PASSWORD'})`)
    if (seededDemo) {
      console.log('Demo marketplace data seeded (14 listings, 6 buyers, 14 sellers, requests, offers, orders, messages).')
      console.log(`Demo accounts all use password: ${demoPassword}`)
      console.log('  Buyer:  mrittika@demo.notunayon.com')
      console.log('  Seller: barendra-rice@demo.notunayon.com')
    }
    if (adminCreated && generatedAdminPassword) console.log(`  Admin:  ${admin.email} / ${adminPassword}`)
  }

  return {
    admin,
    adminCreated,
    adminPassword: adminCreated && generatedAdminPassword ? adminPassword : undefined,
    demoPassword: seededDemo ? demoPassword : undefined,
    seededDemo,
  }
}

const isMain = process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]
if (isMain) {
  const prodOnly = process.argv.includes('--prod')
  const db = openDatabase(config.databasePath)
  try {
    seedDatabase(db, { demo: !prodOnly })
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  } finally {
    db.close()
  }
}
