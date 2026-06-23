import { useState, useEffect, useRef } from 'react'
import mqtt from 'mqtt'
import { motion, AnimatePresence } from 'motion/react'
import {
  CarProfile,
  WifiHigh,
  WifiSlash,
  User,
  LockKey,
  SignOut,
  ArrowRight,
  ArrowLeft,
  ChartLineUp,
  ShieldCheck,
  TerminalWindow,
  Car,
  XCircle,
  VideoCamera,
  Cpu
} from '@phosphor-icons/react'
import { cn } from './lib/utils'

// Utility for true glassmorphism panels
const GlassPanel = ({ className, children, ...props }) => (
  <div 
    className={cn(
      "bg-white/[0.02] backdrop-blur-xl border border-white/[0.05] shadow-[inset_0_1px_0_rgba(255,255,255,0.02)] rounded-2xl overflow-hidden",
      className
    )}
    {...props}
  >
    {children}
  </div>
)

function App() {
  // --- States ---
  const [currentView, setCurrentView] = useState("dashboard") // "dashboard" | "admin"
  const [isConnected, setIsConnected] = useState(false)
  const [nodeStatus, setNodeStatus] = useState("OFFLINE") 
  const [availableSlots, setAvailableSlots] = useState(0)
  const [slots, setSlots] = useState({ slot1: "0", slot2: "0", slot3: "0" })
  
  // Auth States
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [showLoginModal, setShowLoginModal] = useState(false)
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [loginMessage, setLoginMessage] = useState("")
  
  // Log States
  const [logs, setLogs] = useState([])
  
  const mqttClientRef = useRef(null)
  const logsContainerRef = useRef(null)

  const addLog = (message, type = 'info') => {
    const time = new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second:'2-digit' })
    setLogs(prev => [...prev.slice(-49), { id: Date.now() + Math.random(), time, message, type }])
  }

  // Auto scroll logs without scrolling the whole page
  useEffect(() => {
    if (logsContainerRef.current) {
      logsContainerRef.current.scrollTop = logsContainerRef.current.scrollHeight
    }
  }, [logs])

  // --- Effects ---
  useEffect(() => {
    document.documentElement.classList.add('dark')
    
    addLog("Initializing SYSTEM_KERNEL...", "system")
    addLog("WSS_PROTOCOL: CONNECTING to broker.hivemq.com:8884", "system")

    const clientId = 'smartpark_web_' + Math.random().toString(16).substr(2, 8)
    const client = mqtt.connect('wss://broker.hivemq.com:8884/mqtt', {
      clientId: clientId,
      keepalive: 60,
      clean: true,
      reconnectPeriod: 1000
    })

    mqttClientRef.current = client

    client.on('connect', () => {
      setIsConnected(true)
      addLog("WSS_LINK_ESTABLISHED", "success")
      const subOptions = { qos: 0 }
      client.subscribe('parkir/status', subOptions)
      client.subscribe('parkir/tersedia', subOptions)
      client.subscribe('parkir/slot1', subOptions)
      client.subscribe('parkir/slot2', subOptions)
      client.subscribe('parkir/slot3', subOptions)
      addLog("SUBSCRIPTION_SET [parkir/#]", "info")
      
      addLog("TX: NODE_SYNC_REQ", "tx")
      client.publish('parkir/status', 'SYNC')
    })

    client.on('message', (topic, message) => {
      const payload = message.toString()
      addLog(`RX: [${topic}] -> ${payload}`, "rx")
      
      switch (topic) {
        case 'parkir/status':
          if (payload === 'ONLINE' || payload === 'OFFLINE') setNodeStatus(payload)
          break
        case 'parkir/tersedia':
          setAvailableSlots(parseInt(payload, 10) || 0)
          break
        case 'parkir/slot1':
          setSlots(prev => ({ ...prev, slot1: payload }))
          break
        case 'parkir/slot2':
          setSlots(prev => ({ ...prev, slot2: payload }))
          break
        case 'parkir/slot3':
          setSlots(prev => ({ ...prev, slot3: payload }))
          break
        default:
          break
      }
    })

    client.on('close', () => {
      if (isConnected) {
        setIsConnected(false)
        setNodeStatus("OFFLINE")
        addLog("WSS_LINK_DOWN: Connection lost.", "error")
      }
    })

    return () => {
      if (client) client.end()
    }
  }, [])

  // --- Handlers ---
  const handleSyncNode = () => {
    if (mqttClientRef.current && isConnected) {
      addLog("TX: MANUAL_SYNC_REQ", "tx")
      mqttClientRef.current.publish('parkir/status', 'SYNC')
    }
  }

  const handleLogin = (e) => {
    e.preventDefault()
    if (username === "admin" && password === "admin123") {
      setIsLoggedIn(true)
      setLoginMessage("")
      setShowLoginModal(false)
      setCurrentView("admin") // Switch to admin view automatically
      addLog("AUTH: ROOT_ACCESS_GRANTED", "success")
      setUsername("")
      setPassword("")
    } else {
      setLoginMessage("Kredensial tidak valid.")
      addLog(`AUTH: FAILED_ATTEMPT (user:${username})`, "error")
      setTimeout(() => setLoginMessage(""), 3000)
    }
  }

  const handleLogout = () => {
    setIsLoggedIn(false)
    setCurrentView("dashboard") // Kick back to public view
    setLoginMessage("")
    addLog("AUTH: SESSION_TERMINATED", "info")
  }

  const handleGate = (gate) => {
    if (mqttClientRef.current && isConnected && nodeStatus === "ONLINE" && isLoggedIn) {
      addLog(`TX: GATE_OVERRIDE_${gate.toUpperCase()}`, "tx")
      mqttClientRef.current.publish(`parkir/gate_${gate}/override`, 'BUKA')
    } else {
      addLog(`DENIED: GATE_OVERRIDE_${gate.toUpperCase()}`, "error")
    }
  }

  const handleNavClick = (view) => {
    if (view === "admin") {
      if (!isLoggedIn) {
        setShowLoginModal(true)
      } else {
        setCurrentView("admin")
      }
    } else {
      setCurrentView("dashboard")
    }
  }

  // --- Render Helpers ---
  const renderParkingBay = (slotNum, status) => {
    const isOccupied = status === "1"
    
    return (
      <div key={`bay-${slotNum}`} className="relative flex flex-col items-center justify-center w-[90px] sm:w-[130px] h-[180px] sm:h-[250px] border-x-[3px] border-t-[3px] border-dashed border-white/20 shrink-0 group transition-all duration-500 bg-white/[0.01] rounded-t-xl overflow-hidden">
        
        {/* Giant Floor Text marking */}
        <div className="absolute top-4 font-mono text-4xl sm:text-6xl font-bold text-white/[0.04] z-0 select-none">
          A0{slotNum}
        </div>

        {isOccupied ? (
          // OCCUPIED STATE: Red Hologram Car
          <motion.div 
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            className="absolute inset-x-1 sm:inset-x-2 inset-y-3 sm:inset-y-4 bg-[#FF2A2A]/5 border border-[#FF2A2A]/30 rounded-xl flex items-center justify-center shadow-[0_0_30px_rgba(255,42,42,0.15)] z-10"
          >
            {/* The actual car body */}
            <div className="w-[50px] sm:w-[70px] h-[130px] sm:h-[180px] border-2 border-[#FF2A2A] rounded-2xl flex flex-col items-center justify-between py-2 sm:py-3 relative bg-black/80 shadow-[0_0_20px_#FF2A2A_inset]">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-[#FF2A2A]/20 to-transparent animate-pulse rounded-2xl" />
                <div className="w-8 sm:w-10 h-1.5 sm:h-2 bg-[#FF2A2A]/60 rounded-full" />
                <Car weight="duotone" className="w-8 h-8 sm:w-14 sm:h-14 text-[#FF2A2A] drop-shadow-[0_0_10px_#FF2A2A]" />
                <div className="w-10 sm:w-12 h-1.5 sm:h-2 bg-[#FF2A2A] rounded-full shadow-[0_0_15px_#FF2A2A]" />
            </div>
          </motion.div>
        ) : (
          // AVAILABLE STATE: Neon Green Lines
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 flex items-center justify-center z-10"
          >
            <div className="absolute inset-x-2 sm:inset-x-3 inset-y-4 sm:inset-y-6 border-2 border-transparent border-t-[#00E559]/40 border-b-[#00E559]/40 transition-all duration-1000 group-hover:border-t-[#00E559] group-hover:border-b-[#00E559] rounded-xl shadow-[0_0_20px_rgba(0,229,89,0.1)_inset]" />
            <div className="font-mono text-[10px] sm:text-xs text-[#00E559] tracking-widest uppercase rotate-90 whitespace-nowrap opacity-70 group-hover:opacity-100 group-hover:drop-shadow-[0_0_8px_#00E559]">
              Available
            </div>
          </motion.div>
        )}
      </div>
    )
  }

  const getLogColor = (type) => {
    switch(type) {
      case 'rx': return 'text-blue-400'
      case 'tx': return 'text-purple-400'
      case 'success': return 'text-[#00E559]'
      case 'error': return 'text-[#FF2A2A]'
      case 'system': return 'text-yellow-400'
      default: return 'text-white/60'
    }
  }

  // --- Animation Variants ---
  const containerVars = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } },
    exit: { opacity: 0, transition: { duration: 0.2 } }
  }
  const itemVars = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100, damping: 20 } }
  }

  return (
    <div className="min-h-[100dvh] bg-noise bg-[#050505] text-white/90 selection:bg-white/20 relative overflow-hidden flex flex-col">
      
      {/* AMBIENT LIGHTING */}
      <div className={cn(
        "absolute top-[-10%] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] opacity-40 blur-3xl pointer-events-none transition-colors duration-1000",
        currentView === "admin" ? "from-[#FF2A2A]/10 via-transparent to-transparent" : "from-[#00E559]/10 via-transparent to-transparent"
      )} />

      {/* HEADER */}
      <header className="sticky top-0 z-50 bg-[#050505]/80 backdrop-blur-2xl border-b border-white/[0.04]">
        <div className="flex h-16 items-center justify-between px-4 sm:px-6 max-w-[1400px] mx-auto w-full">
          
          {/* BRAND & NAVIGATION */}
          <div className="flex items-center gap-4 sm:gap-8">
            <div className="flex items-center gap-3">
              <CarProfile weight="duotone" className="w-6 h-6 text-white/80 shrink-0" />
              <h1 className="font-semibold text-lg tracking-tight text-white hidden sm:block">
                Smart<span className="text-white/40 font-normal">Parking</span>
              </h1>
            </div>

            <nav className="flex items-center gap-1 bg-white/[0.02] p-1 rounded-lg border border-white/5">
              <button 
                onClick={() => handleNavClick("dashboard")}
                className={cn(
                  "px-3 sm:px-4 py-1.5 rounded-md text-[10px] sm:text-xs font-medium transition-all flex items-center gap-1.5",
                  currentView === "dashboard" 
                    ? "bg-white/10 text-white shadow-sm" 
                    : "text-white/40 hover:text-white/80 hover:bg-white/5"
                )}
              >
                <VideoCamera weight={currentView === "dashboard" ? "fill" : "regular"} className="w-4 h-4" />
                <span className="hidden sm:inline">Live Monitor</span>
                <span className="sm:hidden">Live</span>
              </button>
              <button 
                onClick={() => handleNavClick("admin")}
                className={cn(
                  "px-3 sm:px-4 py-1.5 rounded-md text-[10px] sm:text-xs font-medium transition-all flex items-center gap-1.5",
                  currentView === "admin" 
                    ? "bg-white/10 text-white shadow-sm" 
                    : "text-white/40 hover:text-white/80 hover:bg-white/5"
                )}
              >
                <Cpu weight={currentView === "admin" ? "fill" : "regular"} className="w-4 h-4" />
                <span className="hidden sm:inline">Admin Console</span>
                <span className="sm:hidden">Admin</span>
                {!isLoggedIn && <LockKey className="w-3 h-3 opacity-50" />}
              </button>
            </nav>
          </div>

          {/* STATUS & ACTIONS */}
          <div className="flex items-center gap-4">
            <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.03] border border-white/5">
              <div className={cn("w-1.5 h-1.5 rounded-full transition-colors duration-300", isConnected ? "bg-[#00E559] shadow-[0_0_8px_#00E559]" : "bg-[#FF2A2A] shadow-[0_0_8px_#FF2A2A]")} />
              <span className="font-mono text-[10px] tracking-widest uppercase text-white/60">
                {isConnected ? "WSS_LINK_ACTIVE" : "WSS_LINK_DOWN"}
              </span>
            </div>

            <button 
              onClick={handleSyncNode}
              disabled={!isConnected}
              className={cn(
                "hidden sm:flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide uppercase transition-all duration-300",
                nodeStatus === "ONLINE" 
                  ? "bg-[#00E559]/10 text-[#00E559] border border-[#00E559]/20 hover:bg-[#00E559]/20 shadow-[inset_0_0_10px_rgba(0,229,89,0.1)]" 
                  : "bg-[#FF2A2A]/10 text-[#FF2A2A] border border-[#FF2A2A]/20 hover:bg-[#FF2A2A]/20"
              )}
            >
              {nodeStatus === "ONLINE" ? <WifiHigh weight="bold" /> : <WifiSlash weight="bold" />}
              {nodeStatus === "ONLINE" ? "NODE_UP" : "NODE_DOWN"}
            </button>

            {/* AUTH BUTTON */}
            <div className="hidden sm:block w-[1px] h-6 bg-white/10 mx-2" />
            
            {isLoggedIn ? (
              <button 
                onClick={handleLogout}
                className="flex items-center gap-2 px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide bg-white/5 text-white/80 border border-white/10 hover:bg-[#FF2A2A]/20 hover:text-[#FF2A2A] hover:border-[#FF2A2A]/30 transition-all duration-300"
              >
                <SignOut weight="bold" /> <span className="hidden sm:inline">Logout</span>
              </button>
            ) : (
              <button 
                onClick={() => setShowLoginModal(true)}
                className="flex items-center gap-2 px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide bg-white text-black hover:bg-white/90 shadow-[0_0_15px_rgba(255,255,255,0.2)] transition-all duration-300"
              >
                <User weight="bold" /> <span className="hidden sm:inline">Admin Login</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6 max-w-[1400px] mx-auto w-full relative z-10 pb-24 overflow-x-hidden">
        
        <AnimatePresence mode="wait">
          
          {/* =====================================================================
              VIEW: PUBLIC DASHBOARD
              ===================================================================== */}
          {currentView === "dashboard" && (
            <motion.section 
              key="view-dashboard"
              variants={containerVars} 
              initial="hidden" 
              animate="show" 
              exit="exit"
              className="space-y-6 pt-4"
            >
              <motion.div variants={itemVars} className="flex items-center gap-3 mb-4 sm:mb-8">
                <ChartLineUp weight="bold" className="w-5 h-5 text-white/40" />
                <h2 className="text-xl font-medium tracking-tight">Public Telemetry Grid</h2>
              </motion.div>
              
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                
                {/* CAPACITY HERO */}
                <motion.div variants={itemVars} className="lg:col-span-1">
                  <GlassPanel className="h-full p-6 sm:p-8 flex flex-col justify-between min-h-[300px] lg:min-h-[400px] relative overflow-hidden group">
                    
                    {/* Background Car Image */}
                    <div className="absolute inset-0 z-0 mix-blend-screen">
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/60 to-transparent z-10" />
                      <img 
                        src="/car.png" 
                        alt="Dark Tech Car" 
                        className="w-full h-full object-cover opacity-50 group-hover:opacity-80 group-hover:scale-110 transition-all duration-1000 ease-out grayscale group-hover:grayscale-0"
                      />
                    </div>

                    <div className="relative z-20">
                      <div className="font-mono text-xs tracking-widest text-white/40 uppercase mb-2">Network Capacity</div>
                      <div className="text-sm text-white/60">ZONA_A / FL_01</div>
                    </div>
                    
                    <div className="relative z-20 mt-12 lg:mt-0">
                      <div className="flex items-baseline gap-2">
                        <span className={cn(
                          "font-mono text-[5rem] sm:text-[6rem] leading-none font-light tracking-tighter tabular-nums transition-colors duration-500",
                          availableSlots > 0 ? "text-white" : "text-[#FF2A2A] shadow-[0_0_20px_#FF2A2A]"
                        )}>
                          {availableSlots}
                        </span>
                        <span className="font-mono text-xl sm:text-2xl text-white/20">/3</span>
                      </div>
                      
                      <div className="mt-8 h-1 w-full bg-white/5 overflow-hidden rounded-full relative">
                        <div className="absolute inset-0 w-full h-full border border-white/10 rounded-full" />
                        <div 
                          className={cn("h-full transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] shadow-[0_0_10px_currentColor]", availableSlots === 0 ? "bg-[#FF2A2A]" : "bg-white/80")} 
                          style={{ width: `${((3 - availableSlots) / 3) * 100}%` }}
                        />
                      </div>
                    </div>
                  </GlassPanel>
                </motion.div>

                {/* VISUAL PARKING MAP */}
                <motion.div variants={itemVars} className="lg:col-span-3">
                  <GlassPanel className="h-full p-6 sm:p-8 min-h-[300px] lg:min-h-[400px] flex flex-col relative overflow-hidden">
                    <div className="font-mono text-xs tracking-widest text-white/40 uppercase mb-6 flex justify-between">
                      <span>Bay Top-Down View</span>
                      <span className="text-[#00E559] animate-pulse">● LIVE SENSORS</span>
                    </div>
                    
                    {/* The "Street" / Parking Lot area */}
                    <div className="flex-1 w-full flex items-center justify-start sm:justify-center gap-4 sm:gap-12 lg:gap-16 relative px-2 sm:px-4 overflow-x-auto pb-6 sm:pb-0 mt-8 hide-scrollbar">
                      {/* Pavement Texture Line */}
                      <div className="absolute bottom-0 sm:bottom-4 w-full min-w-[500px] h-1 bg-white/10 border-b border-dashed border-white/20" />
                      
                      {renderParkingBay(1, slots.slot1)}
                      {renderParkingBay(2, slots.slot2)}
                      {renderParkingBay(3, slots.slot3)}
                    </div>
                  </GlassPanel>
                </motion.div>

              </div>
            </motion.section>
          )}

          {/* =====================================================================
              VIEW: ADMIN CONSOLE
              ===================================================================== */}
          {currentView === "admin" && isLoggedIn && (
            <motion.section 
              key="view-admin"
              variants={containerVars} 
              initial="hidden" 
              animate="show" 
              exit="exit"
              className="space-y-6 pt-4"
            >
              <motion.div variants={itemVars} className="flex items-center justify-between mb-4 sm:mb-8">
                <div className="flex items-center gap-3">
                  <ShieldCheck weight="bold" className="w-5 h-5 text-[#FF2A2A]" />
                  <h2 className="text-xl font-medium tracking-tight">Root Admin Console</h2>
                </div>
              </motion.div>

              <div className="flex flex-col gap-6 h-full">
                
                {/* GATE CONTROLS (HORIZONTAL) */}
                <motion.div variants={itemVars} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* ENTRY GATE */}
                  <GlassPanel className="p-6 md:p-8 flex flex-col xl:flex-row items-start xl:items-center justify-between gap-6">
                    <div className="flex items-center gap-5">
                      <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#00E559]/10 border border-[#00E559]/20 flex items-center justify-center shadow-[inset_0_0_15px_rgba(0,229,89,0.1)] shrink-0">
                        <ArrowRight weight="bold" className="w-6 h-6 sm:w-7 sm:h-7 text-[#00E559]" />
                      </div>
                      <div>
                        <div className="font-mono text-[10px] tracking-widest text-white/40 uppercase mb-1 flex items-center gap-2">
                          <div className="w-1.5 h-1.5 rounded-full bg-[#00E559] animate-pulse" />
                          Hardware Override
                        </div>
                        <h3 className="text-base sm:text-lg font-medium text-white tracking-tight">Entry Gate Control</h3>
                      </div>
                    </div>
                    
                    <button 
                      onClick={() => handleGate('in')}
                      disabled={!isConnected || nodeStatus !== "ONLINE"}
                      className="w-full xl:w-auto px-6 sm:px-8 py-3 sm:py-3.5 rounded-xl bg-[#00E559]/10 border border-[#00E559]/30 text-[#00E559] font-bold text-xs sm:text-sm tracking-widest uppercase hover:bg-[#00E559]/20 hover:border-[#00E559]/50 hover:shadow-[0_0_20px_rgba(0,229,89,0.2)] active:scale-[0.98] disabled:opacity-30 disabled:pointer-events-none transition-all whitespace-nowrap"
                    >
                      TRIGGER IN
                    </button>
                  </GlassPanel>

                  {/* EXIT GATE */}
                  <GlassPanel className="p-6 md:p-8 flex flex-col xl:flex-row items-start xl:items-center justify-between gap-6">
                    <div className="flex items-center gap-5">
                      <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#FF2A2A]/10 border border-[#FF2A2A]/20 flex items-center justify-center shadow-[inset_0_0_15px_rgba(255,42,42,0.1)] shrink-0">
                        <ArrowLeft weight="bold" className="w-6 h-6 sm:w-7 sm:h-7 text-[#FF2A2A]" />
                      </div>
                      <div>
                        <div className="font-mono text-[10px] tracking-widest text-white/40 uppercase mb-1 flex items-center gap-2">
                          <div className="w-1.5 h-1.5 rounded-full bg-[#FF2A2A] animate-pulse" />
                          Hardware Override
                        </div>
                        <h3 className="text-base sm:text-lg font-medium text-white tracking-tight">Exit Gate Control</h3>
                      </div>
                    </div>
                    
                    <button 
                      onClick={() => handleGate('out')}
                      disabled={!isConnected || nodeStatus !== "ONLINE"}
                      className="w-full xl:w-auto px-6 sm:px-8 py-3 sm:py-3.5 rounded-xl bg-[#FF2A2A]/10 border border-[#FF2A2A]/30 text-[#FF2A2A] font-bold text-xs sm:text-sm tracking-widest uppercase hover:bg-[#FF2A2A]/20 hover:border-[#FF2A2A]/50 hover:shadow-[0_0_20px_rgba(255,42,42,0.2)] active:scale-[0.98] disabled:opacity-30 disabled:pointer-events-none transition-all whitespace-nowrap"
                    >
                      TRIGGER OUT
                    </button>
                  </GlassPanel>
                </motion.div>

                {/* TERMINAL LOG PANEL (FULL WIDTH) */}
                <motion.div variants={itemVars} className="w-full">
                  <GlassPanel className="h-[400px] sm:h-[550px] p-0 flex flex-col bg-black/60 border-black/80">
                    <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-white/5 bg-white/[0.02]">
                      <div className="flex items-center gap-3">
                        <TerminalWindow className="w-4 h-4 sm:w-5 sm:h-5 text-white/60" />
                        <span className="font-mono text-xs sm:text-sm tracking-widest text-white/60 uppercase">System Network Event Log</span>
                      </div>
                      <div className="flex gap-1.5 sm:gap-2">
                        <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-white/10" />
                        <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-white/10" />
                        <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-[#00E559]" />
                      </div>
                    </div>
                    <div 
                      ref={logsContainerRef}
                      className="flex-1 p-4 sm:p-6 font-mono text-[10px] sm:text-sm overflow-y-auto space-y-2 custom-scrollbar scroll-smooth"
                    >
                      {logs.map((log) => (
                        <div key={log.id} className="flex gap-2 sm:gap-4 hover:bg-white/[0.02] px-1 sm:px-2 py-1 rounded transition-colors group">
                          <span className="text-white/30 shrink-0 select-none">[{log.time}]</span>
                          <span className={cn("break-all group-hover:brightness-125 transition-all", getLogColor(log.type))}>
                            {log.message}
                          </span>
                        </div>
                      ))}
                    </div>
                  </GlassPanel>
                </motion.div>

              </div>
            </motion.section>
          )}

        </AnimatePresence>
      </main>

      {/* LOGIN MODAL */}
      <AnimatePresence>
        {showLoginModal && !isLoggedIn && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#050505]/80 backdrop-blur-md p-4"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }} 
              animate={{ scale: 1, y: 0 }} 
              exit={{ scale: 0.95, y: 20 }}
              className="w-full max-w-md"
            >
              <GlassPanel className="p-6 sm:p-8 relative">
                <button 
                  onClick={() => setShowLoginModal(false)}
                  className="absolute top-4 right-4 sm:top-6 sm:right-6 text-white/30 hover:text-white transition-colors"
                >
                  <XCircle weight="fill" className="w-6 h-6" />
                </button>
                
                <div className="font-mono text-xs tracking-widest text-white/40 uppercase mb-8">Authentication Required</div>
                
                <div className="flex justify-center mb-8">
                  <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                    <ShieldCheck weight="duotone" className="w-8 h-8 text-white/80" />
                  </div>
                </div>

                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-3">
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                      <input 
                        type="text"
                        placeholder="Username" 
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="w-full bg-white/[0.03] border border-white/10 rounded-lg pl-10 pr-4 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/30 focus:bg-white/[0.08] transition-all font-mono"
                      />
                    </div>
                    <div className="relative">
                      <LockKey className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                      <input 
                        type="password" 
                        placeholder="Passcode" 
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full bg-white/[0.03] border border-white/10 rounded-lg pl-10 pr-4 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/30 focus:bg-white/[0.08] transition-all font-mono"
                      />
                    </div>
                  </div>
                  
                  {loginMessage && (
                    <p className="text-xs text-[#FF2A2A] font-mono animate-pulse text-center">{loginMessage}</p>
                  )}
                  
                  <button 
                    type="submit" 
                    className="w-full bg-white text-black font-semibold text-sm py-3 rounded-lg hover:bg-white/90 active:scale-[0.98] transition-all shadow-[0_0_15px_rgba(255,255,255,0.2)] mt-4"
                  >
                    Verify Identity
                  </button>
                </form>
              </GlassPanel>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  )
}

export default App
