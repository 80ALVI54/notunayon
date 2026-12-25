import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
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
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/marketplace" element={<Marketplace />} />
        <Route path="/marketplace/:id" element={<ListingDetails />} />
        <Route path="/requests" element={<Requests />} />
        <Route path="/how-it-works" element={<HowItWorks />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/logistics" element={<Logistics />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="*" element={<NotFound />} />
      </Route>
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
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <MotionConfig reducedMotion="user">
          <AppRoutes />
        </MotionConfig>
      </AppProvider>
    </BrowserRouter>
  )
}
