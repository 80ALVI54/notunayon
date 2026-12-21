import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppProvider } from './context/AppProvider.tsx'
import { useApp } from './context/useApp.ts'
import { dashboardPathFor } from './data/constants.ts'
import type { DashboardRole } from './types/index.ts'
import PublicLayout from './components/block/PublicLayout.tsx'
import About from './pages/About.tsx'
import AdminDashboard from './pages/AdminDashboard.tsx'
import BuyerDashboard from './pages/BuyerDashboard.tsx'
import Contact from './pages/Contact.tsx'
import Home from './pages/Home.tsx'
import HowItWorks from './pages/HowItWorks.tsx'
import ListingDetails from './pages/ListingDetails.tsx'
import Login from './pages/Login.tsx'
import Logistics from './pages/Logistics.tsx'
import Marketplace from './pages/Marketplace.tsx'
import NotFound from './pages/NotFound.tsx'
import Register from './pages/Register.tsx'
import ResetPassword from './pages/ResetPassword.tsx'
import VerifyEmail from './pages/VerifyEmail.tsx'
import Requests from './pages/Requests.tsx'
import SellerDashboard from './pages/SellerDashboard.tsx'
import './index.css'

function RoleRoute({ role, children }: { role: DashboardRole; children: ReactNode }) {
  const { user, loading } = useApp()
  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-canvas text-[11px] text-muted">
        Loading…
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== role) return <Navigate to={dashboardPathFor(user.role)} replace />
  return <>{children}</>
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<PublicLayout><Home /></PublicLayout>} />
      <Route path="/marketplace" element={<PublicLayout><Marketplace /></PublicLayout>} />
      <Route path="/marketplace/:id" element={<PublicLayout><ListingDetails /></PublicLayout>} />
      <Route path="/requests" element={<PublicLayout><Requests /></PublicLayout>} />
      <Route path="/how-it-works" element={<PublicLayout><HowItWorks /></PublicLayout>} />
      <Route path="/about" element={<PublicLayout><About /></PublicLayout>} />
      <Route path="/contact" element={<PublicLayout><Contact /></PublicLayout>} />
      <Route path="/logistics" element={<PublicLayout><Logistics /></PublicLayout>} />
      <Route path="/login" element={<PublicLayout><Login /></PublicLayout>} />
      <Route path="/register" element={<PublicLayout><Register /></PublicLayout>} />
      <Route path="/verify-email" element={<PublicLayout><VerifyEmail /></PublicLayout>} />
      <Route path="/reset-password" element={<PublicLayout><ResetPassword /></PublicLayout>} />
      <Route
        path="/seller-dashboard/*"
        element={
          <RoleRoute role="seller">
            <SellerDashboard />
          </RoleRoute>
        }
      />
      <Route
        path="/buyer-dashboard/*"
        element={
          <RoleRoute role="buyer">
            <BuyerDashboard />
          </RoleRoute>
        }
      />
      <Route
        path="/admin/*"
        element={
          <RoleRoute role="admin">
            <AdminDashboard />
          </RoleRoute>
        }
      />
      <Route path="*" element={<PublicLayout><NotFound /></PublicLayout>} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppRoutes />
      </AppProvider>
    </BrowserRouter>
  )
}
