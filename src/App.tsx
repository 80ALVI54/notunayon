import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import { AppProvider } from './context/AppProvider.tsx'
import { useApp } from './context/useApp.ts'
import PublicLayout from './components/block/PublicLayout.tsx'
import Chatbot from './components/chatbot/Chatbot.tsx'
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
import Requests from './pages/Requests.tsx'
import SellerDashboard from './pages/SellerDashboard.tsx'
import './index.css'

function AppRoutes() {
  const { listings } = useApp()

  return (
    <>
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
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="/seller-dashboard/*" element={<SellerDashboard />} />
        <Route path="/buyer-dashboard/*" element={<BuyerDashboard />} />
        <Route path="/admin/*" element={<AdminDashboard />} />
      </Routes>
      <Chatbot listings={listings} />
    </>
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
