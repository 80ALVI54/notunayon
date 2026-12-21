export type Language = 'en' | 'bn'
export type Theme = 'light' | 'dark'
export type UserRole = 'buyer' | 'seller'
export type DashboardRole = UserRole | 'admin'
export type AccountRole = UserRole | 'admin'
export type AccountStatus = 'active' | 'pending' | 'approved' | 'rejected' | 'suspended'

export interface User {
  id: number
  name: string
  business: string
  business_name?: string
  email: string
  phone: string
  location: string
  industry: string
  materials: string
  role: AccountRole
  type: AccountRole
  status: AccountStatus
  email_verified: boolean
  verified: boolean
  created_at: string
}

export interface Category {
  id: number
  name: string
  label_bn: string
  listing_count?: number
  active_listing_count?: number
}

export interface Listing {
  id: string
  name: string
  category: string
  category_id?: number
  price: number
  price_per_kg?: number
  unit: string
  quantity: number
  quantity_kg?: number
  quantityUnit: string
  seller: string
  seller_id?: number
  seller_verified?: boolean
  location: string
  condition: string
  availability: string
  frequency: string
  minimum: number
  description: string
  image: string
  color: string
  negotiable?: boolean
  tags: string[]
  paused?: boolean
  status?: string
  views?: number
  created_at?: string
  updated_at?: string
}

export interface BuyerRequest {
  id: string
  material: string
  category: string
  quantity: string
  location: string
  budget: string
  target_price?: number | null
  buyer: string
  buyer_id?: number
  date: string
  condition: string
  deliveryDate?: string
  requirements?: string
  status?: string
  created_at?: string
}

export type OfferStatus = 'Pending' | 'Accepted' | 'Rejected' | 'Countered' | 'Withdrawn'

export interface Offer {
  id: string
  listing_id?: string
  listing_name?: string
  buyer_id?: number
  seller_id?: number
  seller?: string
  buyer: string
  material: string
  price: number
  quantity: string
  quantity_kg?: number
  message: string
  date: string
  status: OfferStatus
  counter_price?: number | null
  counter_message?: string | null
  order_id?: number | null
}

export interface TransactionRecord {
  id: string
  db_id?: number
  order_no?: string
  listing_id?: string
  offer_id?: string | null
  buyer_id?: number
  seller_id?: number
  buyer: string
  seller?: string
  material: string
  quantity: string
  quantity_kg?: number
  unit_price?: number
  total_amount?: number
  amount: string
  date: string
  status: string
}

export interface SeedUser {
  id?: number
  name: string
  type: string
  location: string
  status: string
}

export interface MatchResult {
  listing: Listing
  proximity: string
  score: number
  reasons: string[]
}

export interface NotificationItem {
  id: number
  type: string
  title: string
  body: string
  link: string
  read: boolean
  date: string
  created_at: string
}

export interface MessageItem {
  id: number
  from_self: boolean
  text: string
  time: string
  created_at?: string
}

export interface MessageThread {
  key: string
  other_id: number
  other_name: string
  listing_id: string | null
  listing_name: string
  last_time: string
  unread: number
  messages: MessageItem[]
}

export interface AnalyticsData {
  role: 'buyer' | 'seller'
  views: number
  offers: number
  value: number
  activeDays: number
  weekly: number[]
  weeklyTotal: number
  categories: Array<{ name: string; percent: number }>
}

export interface AdminStats {
  totalUsers: number
  buyers: number
  sellers: number
  activeListings: number
  pendingVerifications: number
  transactions: number
  openReports: number
  weekly: number[]
  categories: Array<{ name: string; percent: number }>
  completedRevenue: number
  recentUsers: User[]
}
