import { useState, useEffect, useCallback } from 'react'
import { Power, PowerOff, RotateCcw, Loader2, Wifi, WifiOff, RefreshCw } from 'lucide-react'

interface PcStatus {
    online: boolean
    lastSeen?: string | null
    secondsAgo?: number | null
    pcName?: string
    error?: string
}

function App() {
    const [status, setStatus] = useState<PcStatus>({ online: false })
    const [loading, setLoading] = useState(true)
    const [actionLoading, setActionLoading] = useState<string | null>(null)
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

    const showToast = (message: string, type: 'success' | 'error') => {
        setToast({ message, type })
        setTimeout(() => setToast(null), 3000)
    }

    const checkStatus = useCallback(async () => {
        try {
            const res = await fetch('/api/status-pc')
            const data = await res.json()
            setStatus(data)
        } catch (error) {
            console.error('Status check failed:', error)
            setStatus({ online: false, error: 'Connection failed' })
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        checkStatus()
        const interval = setInterval(checkStatus, 10000)
        return () => clearInterval(interval)
    }, [checkStatus])

    const handleWake = async () => {
        setActionLoading('wake')
        try {
            const res = await fetch('/api/wake-pc', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: 'default-user' })
            })
            const data = await res.json()

            if (data.success) {
                showToast('Magic Packet enviado! PC ligando...', 'success')
                setTimeout(checkStatus, 5000)
            } else {
                showToast(data.error || 'Falha ao ligar PC', 'error')
            }
        } catch (error) {
            showToast('Erro de conexão', 'error')
        } finally {
            setActionLoading(null)
        }
    }

    const handleShutdown = async () => {
        if (!confirm('Tem certeza que deseja DESLIGAR o PC?')) return

        setActionLoading('shutdown')
        try {
            const res = await fetch('/api/shutdown-pc', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: 'default-user', action: 'shutdown' })
            })
            const data = await res.json()

            if (data.success) {
                showToast('Comando de desligamento enviado!', 'success')
                setTimeout(checkStatus, 3000)
            } else {
                showToast(data.error || 'Falha ao desligar', 'error')
            }
        } catch (error) {
            showToast('Erro de conexão', 'error')
        } finally {
            setActionLoading(null)
        }
    }

    const handleRestart = async () => {
        if (!confirm('Tem certeza que deseja REINICIAR o PC?')) return

        setActionLoading('restart')
        try {
            const res = await fetch('/api/shutdown-pc', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: 'default-user', action: 'restart' })
            })
            const data = await res.json()

            if (data.success) {
                showToast('Comando de reinício enviado!', 'success')
                setTimeout(checkStatus, 10000)
            } else {
                showToast(data.error || 'Falha ao reiniciar', 'error')
            }
        } catch (error) {
            showToast('Erro de conexão', 'error')
        } finally {
            setActionLoading(null)
        }
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex flex-col items-center justify-center p-4">
            {/* Toast */}
            {toast && (
                <div className={`fixed top-4 left-4 right-4 z-50 p-4 rounded-xl text-center font-medium ${toast.type === 'success' ? 'bg-emerald-500/90' : 'bg-red-500/90'
                    } backdrop-blur-sm`}>
                    {toast.message}
                </div>
            )}

            <div className="glass-card p-8 w-full max-w-sm space-y-8">
                {/* Header */}
                <div className="text-center space-y-2">
                    <h1 className="text-2xl font-bold text-white">PC Remote Control</h1>
                    <p className="text-slate-400 text-sm">Controle seu PC remotamente</p>
                </div>

                {/* Status Indicator */}
                <div className="flex flex-col items-center space-y-4">
                    <div className={`w-32 h-32 rounded-full flex items-center justify-center ${loading
                        ? 'bg-slate-700'
                        : status.online
                            ? 'bg-emerald-500/20 status-online'
                            : 'bg-slate-600/30 status-offline'
                        }`}>
                        {loading ? (
                            <Loader2 className="w-12 h-12 text-slate-400 animate-spin" />
                        ) : status.online ? (
                            <Wifi className="w-12 h-12 text-emerald-400" />
                        ) : (
                            <WifiOff className="w-12 h-12 text-slate-500" />
                        )}
                    </div>

                    <div className="text-center">
                        <p className={`text-xl font-semibold ${status.online ? 'text-emerald-400' : 'text-slate-400'}`}>
                            {loading ? 'Verificando...' : status.online ? 'ONLINE' : 'OFFLINE'}
                        </p>
                        {status.pcName && (
                            <p className="text-sm text-slate-500 mt-1">{status.pcName}</p>
                        )}
                        {status.secondsAgo !== null && status.secondsAgo !== undefined && (
                            <p className="text-xs text-slate-600">Último sinal: {status.secondsAgo}s atrás</p>
                        )}
                    </div>

                    {/* Refresh Button */}
                    <button
                        onClick={checkStatus}
                        className="text-slate-400 hover:text-white transition-colors p-2"
                        disabled={loading}
                    >
                        <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-3 gap-3">
                    {/* Wake/Power On */}
                    <button
                        onClick={handleWake}
                        disabled={actionLoading !== null || status.online}
                        className={`flex flex-col items-center justify-center p-4 rounded-2xl transition-all duration-200 btn-glow ${status.online
                            ? 'bg-slate-700/50 text-slate-500 cursor-not-allowed'
                            : 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 active:scale-95'
                            }`}
                    >
                        {actionLoading === 'wake' ? (
                            <Loader2 className="w-8 h-8 animate-spin" />
                        ) : (
                            <Power className="w-8 h-8" />
                        )}
                        <span className="text-xs mt-2 font-medium">Ligar</span>
                    </button>

                    {/* Shutdown */}
                    <button
                        onClick={handleShutdown}
                        disabled={actionLoading !== null || !status.online}
                        className={`flex flex-col items-center justify-center p-4 rounded-2xl transition-all duration-200 btn-glow ${!status.online
                            ? 'bg-slate-700/50 text-slate-500 cursor-not-allowed'
                            : 'bg-red-500/20 text-red-400 hover:bg-red-500/30 active:scale-95'
                            }`}
                    >
                        {actionLoading === 'shutdown' ? (
                            <Loader2 className="w-8 h-8 animate-spin" />
                        ) : (
                            <PowerOff className="w-8 h-8" />
                        )}
                        <span className="text-xs mt-2 font-medium">Desligar</span>
                    </button>

                    {/* Restart */}
                    <button
                        onClick={handleRestart}
                        disabled={actionLoading !== null || !status.online}
                        className={`flex flex-col items-center justify-center p-4 rounded-2xl transition-all duration-200 btn-glow ${!status.online
                            ? 'bg-slate-700/50 text-slate-500 cursor-not-allowed'
                            : 'bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 active:scale-95'
                            }`}
                    >
                        {actionLoading === 'restart' ? (
                            <Loader2 className="w-8 h-8 animate-spin" />
                        ) : (
                            <RotateCcw className="w-8 h-8" />
                        )}
                        <span className="text-xs mt-2 font-medium">Reiniciar</span>
                    </button>
                </div>

                {/* Footer */}
                <p className="text-center text-xs text-slate-600">
                    Última verificação: {status.lastSeen ? new Date(status.lastSeen).toLocaleTimeString('pt-BR') : '--:--'}
                </p>
            </div>

            {/* Version */}
            <p className="mt-6 text-xs text-slate-700">PC Remote Control v1.0</p>
        </div>
    )
}

export default App
