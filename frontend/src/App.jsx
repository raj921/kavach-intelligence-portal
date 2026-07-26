import Navbar from './components/Navbar'
import Dashboard from './components/Dashboard'

export default function App() {
  return (
    <div className="min-h-screen bg-[#050505] text-white">
      <Navbar />
      <div className="app-shell">
        <Dashboard />
      </div>
    </div>
  )
}
