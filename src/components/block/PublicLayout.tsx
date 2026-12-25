import { useLocation, useOutlet } from 'react-router-dom'
import { motion, AnimatePresence } from 'motion/react'
import { pageTransitions } from '../../motion/index.tsx'
import Footer from './Footer.tsx'
import Navbar from './Navbar.tsx'

export default function PublicLayout() {
  const location = useLocation()
  const outlet = useOutlet()

  return (
    <>
      <Navbar />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={location.pathname}
          variants={pageTransitions}
          initial="initial"
          animate="animate"
          exit="exit"
        >
          {outlet}
        </motion.div>
      </AnimatePresence>
      <Footer />
    </>
  )
}
