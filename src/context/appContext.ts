import { createContext } from 'react'
import type {
  BuyerRequest,
  Category,
  Listing,
  Offer,
  TransactionRecord,
  User,
} from '../types/index.ts'

export interface RegisterPayload {
  role: 'buyer' | 'seller'
  name: string
  business: string
  email: string
  phone: string
  location: string
  industry: string
  materials: string
  password: string
}

export interface OfferPayload {
  listing_id: string
  price: number
  quantity: number
  unit: 'kg' | 'MT'
  message: string
}

export interface ListingPayload {
  name: string
  category: string
  price: number
  unit: string
  quantity: number
  quantityUnit: string
  location: string
  condition: string
  availability: string
  frequency: string
  minimum: number
  description: string
  image?: string
  negotiable?: boolean
}

export interface RequestPayload {
  material: string
  category: string
  quantity: number
  unit: string
  price?: number | null
  location: string
  condition: string
  date: string
  notes: string
}

export interface ProfilePayload {
  name: string
  business: string
  phone: string
  location: string
  businessType: string
}

export interface AppContextValue {
  loading: boolean
  user: User | null
  listings: Listing[]
  myListings: Listing[]
  requests: BuyerRequest[]
  offers: Offer[]
  orders: TransactionRecord[]
  saved: string[]
  categories: Category[]
  refreshListings: () => Promise<void>
  refreshRequests: () => Promise<void>
  refreshMine: () => Promise<void>
  refreshOffers: () => Promise<void>
  refreshOrders: () => Promise<void>
  refreshSaved: () => Promise<void>
  login: (identity: string, password: string) => Promise<User>
  register: (payload: RegisterPayload) => Promise<User>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
  updateProfile: (payload: ProfilePayload) => Promise<User>
  toggleSaved: (listingId: string) => Promise<void>
  submitOffer: (payload: OfferPayload) => Promise<Offer>
  offerAction: (offerId: string, action: 'accept' | 'reject' | 'counter' | 'withdraw', payload?: { price?: number; message?: string }) => Promise<unknown>
  submitContactMessage: (listingId: string, message: string) => Promise<void>
  createListing: (payload: ListingPayload) => Promise<Listing>
  updateListing: (id: string, payload: ListingPayload) => Promise<Listing>
  setListingPaused: (id: string, paused: boolean) => Promise<void>
  deleteListing: (id: string) => Promise<void>
  createRequest: (payload: RequestPayload) => Promise<BuyerRequest>
  closeRequest: (id: string) => Promise<void>
  updateOrderStatus: (orderId: string, status: string) => Promise<void>
}

export const AppContext = createContext<AppContextValue | null>(null)
