import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../api.ts'
import type {
  BuyerRequest,
  Category,
  Listing,
  Offer,
  TransactionRecord,
  User,
} from '../types/index.ts'
import {
  AppContext,
  type ListingPayload,
  type OfferPayload,
  type ProfilePayload,
  type RegisterPayload,
  type RequestPayload,
} from './appContext.ts'

export function AppProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation()

  useEffect(() => {
    document.documentElement.lang = i18n.resolvedLanguage === 'bn' ? 'bn' : 'en'
  }, [i18n.resolvedLanguage])

  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<User | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [listings, setListings] = useState<Listing[]>([])
  const [myListings, setMyListings] = useState<Listing[]>([])
  const [requests, setRequests] = useState<BuyerRequest[]>([])
  const [offers, setOffers] = useState<Offer[]>([])
  const [orders, setOrders] = useState<TransactionRecord[]>([])
  const [saved, setSaved] = useState<string[]>([])

  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null)
      setOffers([])
      setOrders([])
      setSaved([])
      setMyListings([])
    }
    window.addEventListener('notunayon:unauthorized', onUnauthorized)
    return () => window.removeEventListener('notunayon:unauthorized', onUnauthorized)
  }, [])

  const refreshListings = useCallback(async () => {
    const data = await api<{ items: Listing[] }>('/api/listings?pageSize=200&sort=newest')
    setListings(data.items)
  }, [])

  const refreshRequests = useCallback(async () => {
    const data = await api<{ items: BuyerRequest[] }>('/api/requests?pageSize=200')
    setRequests(data.items)
  }, [])

  const refreshMine = useCallback(async () => {
    try {
      const data = await api<{ items: Listing[] }>('/api/listings/mine')
      setMyListings(data.items)
    } catch {
      setMyListings([])
    }
  }, [])

  const refreshOffers = useCallback(async () => {
    try {
      const data = await api<{ items: Offer[] }>('/api/offers?pageSize=200')
      setOffers(data.items)
    } catch {
      setOffers([])
    }
  }, [])

  const refreshOrders = useCallback(async () => {
    try {
      const data = await api<{ items: TransactionRecord[] }>('/api/orders?pageSize=200')
      setOrders(data.items)
    } catch {
      setOrders([])
    }
  }, [])

  const refreshSaved = useCallback(async () => {
    try {
      const data = await api<{ ids: string[] }>('/api/saved')
      setSaved(data.ids)
    } catch {
      setSaved([])
    }
  }, [])

  const loadAccountData = useCallback(
    async (account: User | null) => {
      if (!account) {
        setOffers([])
        setOrders([])
        setSaved([])
        setMyListings([])
        return
      }
      if (account.role === 'buyer') {
        await Promise.all([refreshOffers(), refreshOrders(), refreshSaved()])
      } else if (account.role === 'seller') {
        await Promise.all([refreshOffers(), refreshOrders(), refreshMine()])
      }
    },
    [refreshOffers, refreshOrders, refreshSaved, refreshMine],
  )

  useEffect(() => {
    let active = true
    async function boot() {
      try {
        const [meRes, catRes, listRes, reqRes] = await Promise.all([
          api<{ user: User | null }>('/api/auth/me').catch(() => ({ user: null })),
          api<{ items: Category[] }>('/api/categories').catch(() => ({ items: [] })),
          api<{ items: Listing[] }>('/api/listings?pageSize=200&sort=newest').catch(() => ({ items: [] })),
          api<{ items: BuyerRequest[] }>('/api/requests?pageSize=200').catch(() => ({ items: [] })),
        ])
        if (!active) return
        setCategories(catRes.items)
        setListings(listRes.items)
        setRequests(reqRes.items)
        setUser(meRes.user)
        await loadAccountData(meRes.user)
      } finally {
        if (active) setLoading(false)
      }
    }
    void boot()
    return () => {
      active = false
    }
  }, [loadAccountData])

  const login = useCallback(
    async (identity: string, password: string) => {
      const res = await api<{ user: User }>('/api/auth/login', {
        method: 'POST',
        body: { identity, password },
      })
      setUser(res.user)
      await loadAccountData(res.user)
      return res.user
    },
    [loadAccountData],
  )

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const res = await api<{ user: User }>('/api/auth/register', {
        method: 'POST',
        body: payload,
      })
      setUser(res.user)
      await loadAccountData(res.user)
      return res.user
    },
    [loadAccountData],
  )

  const refreshUser = useCallback(async () => {
    try {
      const res = await api<{ user: User | null }>('/api/auth/me')
      setUser(res.user)
      await loadAccountData(res.user)
    } catch {
      // keep current state when the refresh fails
    }
  }, [loadAccountData])

  const logout = useCallback(async () => {
    try {
      await api('/api/auth/logout', { method: 'POST', body: {} })
    } finally {
      setUser(null)
      setOffers([])
      setOrders([])
      setSaved([])
      setMyListings([])
    }
  }, [])

  const updateProfile = useCallback(async (payload: ProfilePayload) => {
    const res = await api<{ user: User }>('/api/auth/profile', {
      method: 'PATCH',
      body: payload,
    })
    setUser(res.user)
    return res.user
  }, [])

  const toggleSaved = useCallback(
    async (listingId: string) => {
      if (saved.includes(listingId)) {
        await api(`/api/saved/${encodeURIComponent(listingId)}`, { method: 'DELETE' })
        setSaved((ids) => ids.filter((id) => id !== listingId))
      } else {
        await api(`/api/saved/${encodeURIComponent(listingId)}`, { method: 'POST', body: {} })
        setSaved((ids) => [...ids, listingId])
      }
    },
    [saved],
  )

  const submitOffer = useCallback(
    async (payload: OfferPayload) => {
      const res = await api<{ offer: Offer }>('/api/offers', { method: 'POST', body: payload })
      await refreshOffers()
      return res.offer
    },
    [refreshOffers],
  )

  const offerAction = useCallback(
    async (
      offerId: string,
      action: 'accept' | 'reject' | 'counter' | 'withdraw',
      payload?: { price?: number; message?: string },
    ) => {
      const res = await api(`/api/offers/${encodeURIComponent(offerId)}/${action}`, {
        method: 'POST',
        body: payload || {},
      })
      await Promise.all([refreshOffers(), refreshOrders(), refreshListings(), refreshMine()])
      return res
    },
    [refreshOffers, refreshOrders, refreshListings, refreshMine],
  )

  const submitContactMessage = useCallback(async (listingId: string, message: string) => {
    await api('/api/messages', { method: 'POST', body: { listing_id: listingId, body: message } })
  }, [])

  const createListing = useCallback(
    async (payload: ListingPayload) => {
      const res = await api<{ listing: Listing }>('/api/listings', { method: 'POST', body: payload })
      await Promise.all([refreshListings(), refreshMine()])
      return res.listing
    },
    [refreshListings, refreshMine],
  )

  const updateListing = useCallback(
    async (id: string, payload: ListingPayload) => {
      const res = await api<{ listing: Listing }>(`/api/listings/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: payload,
      })
      await Promise.all([refreshListings(), refreshMine()])
      return res.listing
    },
    [refreshListings, refreshMine],
  )

  const setListingPaused = useCallback(
    async (id: string, paused: boolean) => {
      await api(`/api/listings/${encodeURIComponent(id)}/pause`, {
        method: 'PATCH',
        body: { paused },
      })
      await Promise.all([refreshListings(), refreshMine()])
    },
    [refreshListings, refreshMine],
  )

  const deleteListing = useCallback(
    async (id: string) => {
      await api(`/api/listings/${encodeURIComponent(id)}`, { method: 'DELETE' })
      await Promise.all([refreshListings(), refreshMine()])
    },
    [refreshListings, refreshMine],
  )

  const createRequest = useCallback(
    async (payload: RequestPayload) => {
      const res = await api<{ request: BuyerRequest }>('/api/requests', {
        method: 'POST',
        body: payload,
      })
      await refreshRequests()
      return res.request
    },
    [refreshRequests],
  )

  const closeRequest = useCallback(
    async (id: string) => {
      await api(`/api/requests/${encodeURIComponent(id)}/close`, { method: 'PATCH', body: {} })
      await refreshRequests()
    },
    [refreshRequests],
  )

  const updateOrderStatus = useCallback(
    async (orderId: string, status: string) => {
      await api(`/api/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'POST',
        body: { status },
      })
      await Promise.all([refreshOrders(), refreshListings(), refreshMine()])
    },
    [refreshOrders, refreshListings, refreshMine],
  )

  const store = useMemo(
    () => ({
      loading,
      user,
      listings,
      myListings,
      requests,
      offers,
      orders,
      saved,
      categories,
      refreshListings,
      refreshRequests,
      refreshMine,
      refreshOffers,
      refreshOrders,
      refreshSaved,
      login,
      register,
      logout,
      refreshUser,
      updateProfile,
      toggleSaved,
      submitOffer,
      offerAction,
      submitContactMessage,
      createListing,
      updateListing,
      setListingPaused,
      deleteListing,
      createRequest,
      closeRequest,
      updateOrderStatus,
    }),
    [
      loading,
      user,
      listings,
      myListings,
      requests,
      offers,
      orders,
      saved,
      categories,
      refreshListings,
      refreshRequests,
      refreshMine,
      refreshOffers,
      refreshOrders,
      refreshSaved,
      login,
      register,
      logout,
      refreshUser,
      updateProfile,
      toggleSaved,
      submitOffer,
      offerAction,
      submitContactMessage,
      createListing,
      updateListing,
      setListingPaused,
      deleteListing,
      createRequest,
      closeRequest,
      updateOrderStatus,
    ],
  )

  return <AppContext.Provider value={store}>{children}</AppContext.Provider>
}
