import React, { useState, useEffect } from 'react';
import { Shield, Power, LogOut, CheckCircle2, AlertTriangle, User, Key, Mail, Eye, EyeOff } from 'lucide-react';
import { ethers } from 'ethers';
import PatientDashboard from './components/PatientDashboard';
import HospitalDashboard from './components/HospitalDashboard';
import InsuranceDashboard from './components/InsuranceDashboard';

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [user, setUser] = useState<any | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);

  // Form Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('PATIENT');
  const [showPassword, setShowPassword] = useState(false);

  // MetaMask & Web3 State
  const [isMetaMask, setIsMetaMask] = useState(false);
  const [walletAddress, setWalletAddress] = useState('');
  const [contractAddresses, setContractAddresses] = useState<any>({});

  // UI States
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchContractAddresses();
    if (token) {
      fetchUserProfile();
    }
  }, [token]);

  const fetchContractAddresses = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/contracts/addresses');
      const data = await res.json();
      setContractAddresses(data);
    } catch (err) {
      console.error('Error fetching contract addresses:', err);
    }
  };

  const fetchUserProfile = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/auth/me', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.error) {
        handleLogout();
      } else {
        setUser(data.user);
        if (data.user.walletAddress) {
          setWalletAddress(data.user.walletAddress);
        }
      }
    } catch (err) {
      handleLogout();
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    const endpoint = isRegistering ? 'register' : 'login';
    const payload = isRegistering ? { name, email, password, role } : { email, password };

    try {
      const res = await fetch(`http://localhost:5000/api/auth/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data.error) throw new Error(data.error);

      localStorage.setItem('token', data.token);
      setToken(data.token);
      setUser(data.user);
      setSuccess(isRegistering ? 'Account registered successfully!' : 'Logged in successfully!');
      
      // Reset fields
      setName('');
      setEmail('');
      setPassword('');
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
    setWalletAddress('');
    setIsMetaMask(false);
  };

  const toggleMetaMask = async () => {
    if (isMetaMask) {
      setIsMetaMask(false);
      setWalletAddress(user?.walletAddress || '');
      return;
    }

    if (!(window as any).ethereum) {
      setError('MetaMask extension is not installed in your browser.');
      return;
    }

    try {
      setLoading(true);
      const provider = new ethers.BrowserProvider((window as any).ethereum);
      const accounts = await provider.send('eth_requestAccounts', []);
      const address = accounts[0];
      setWalletAddress(address);
      setIsMetaMask(true);

      // Sync wallet address with backend
      if (token) {
        await fetch('http://localhost:5000/api/auth/update-wallet', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ walletAddress: address })
        });
      }
    } catch (err: any) {
      setError('MetaMask connection rejected or failed: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const refreshUserData = () => {
    if (token) {
      fetchUserProfile();
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center relative p-6 bg-[#0B0F19] overflow-hidden">
        {/* Decorative Neon Blurs */}
        <div className="glow-blob w-96 h-96 bg-blue-500/20 top-1/4 left-1/4 animate-pulse-glow"></div>
        <div className="glow-blob w-96 h-96 bg-violet-500/20 bottom-1/4 right-1/4 animate-pulse-glow" style={{ animationDelay: '2s' }}></div>

        <div className="w-full max-w-md glass-panel p-8 rounded-3xl relative z-10 shadow-2xl border-white/5 animate-float">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="inline-flex p-3 rounded-2xl bg-blue-500/10 border border-blue-500/20 mb-3 shadow-[0_0_20px_rgba(59,130,246,0.15)]">
              <Shield className="w-10 h-10 text-blue-500" />
            </div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight">MediShield</h1>
            <p className="text-slate-400 mt-1 text-sm">Decentralized Healthcare Claims Settlement</p>
          </div>

          {/* Form Alerts */}
          {error && (
            <div className="mb-4 p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-red-200 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="mb-4 p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-200 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {/* Auth Form */}
          <form onSubmit={handleAuth} className="space-y-4">
            {isRegistering && (
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 ml-1">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    placeholder="John Doe"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-dark-border bg-dark-bg/40 text-slate-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 ml-1">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  required
                  placeholder="name@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-dark-border bg-dark-bg/40 text-slate-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 ml-1">Password</label>
              <div className="relative">
                <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-dark-border bg-dark-bg/40 text-slate-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {isRegistering && (
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 ml-1">Account Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-dark-border bg-dark-bg/40 text-slate-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
                >
                  <option value="PATIENT">Patient (Insurance Buyer)</option>
                  <option value="HOSPITAL">Hospital (Clinic/Service Provider)</option>
                  <option value="INSURANCE">Insurance Company (Claims Payer)</option>
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 font-extrabold text-white transition duration-200 text-sm mt-4 shadow-[0_0_15px_rgba(59,130,246,0.2)]"
            >
              {loading ? 'Processing...' : isRegistering ? 'Create Account' : 'Log In'}
            </button>
          </form>

          {/* Form Switcher */}
          <div className="text-center mt-6">
            <button
              onClick={() => {
                setIsRegistering(!isRegistering);
                setError(null);
                setSuccess(null);
              }}
              className="text-xs text-blue-400 hover:text-blue-300 font-semibold"
            >
              {isRegistering ? 'Already have an account? Log In' : "Don't have an account? Sign Up"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col">
      {/* Dynamic Glow Blobs */}
      <div className="glow-blob w-[500px] h-[500px] bg-blue-500/10 top-0 left-0"></div>
      <div className="glow-blob w-[500px] h-[500px] bg-violet-500/10 bottom-0 right-0"></div>

      {/* Header / Navbar */}
      <header className="glass-panel border-x-0 border-t-0 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-500/15 border border-blue-500/20">
              <Shield className="w-6 h-6 text-blue-500 animate-pulse-glow" />
            </div>
            <span className="text-xl font-black text-white tracking-tight">MediShield</span>
          </div>

          {/* User Status / Mode Switcher */}
          <div className="flex items-center gap-6 z-10">
            {/* MetaMask Toggle */}
            <button
              onClick={toggleMetaMask}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-bold transition duration-300 ${
                isMetaMask 
                  ? 'bg-amber-500/15 border-amber-500/30 text-amber-400 hover:bg-amber-500/25'
                  : 'bg-dark-card border-dark-border text-slate-400 hover:text-white'
              }`}
            >
              <Power className={`w-3.5 h-3.5 ${isMetaMask ? 'text-amber-400' : 'text-slate-500'}`} />
              {isMetaMask 
                ? `MetaMask: ${walletAddress.substring(0, 6)}...${walletAddress.substring(walletAddress.length - 4)}` 
                : 'Connect MetaMask (On-chain Mode)'}
            </button>

            {/* User Details */}
            <div className="hidden md:flex items-center gap-3 text-right">
              <div>
                <div className="text-sm font-bold text-white">{user.name}</div>
                <div className="text-xs text-slate-400 uppercase tracking-widest">{user.role}</div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 font-bold">
                {user.name.charAt(0)}
              </div>
            </div>

            {/* Logout */}
            <button
              onClick={handleLogout}
              className="p-2.5 rounded-xl bg-dark-card border border-dark-border text-slate-400 hover:text-rose-400 transition duration-200"
              title="Logout"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Dashboard */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 relative z-10">
        {user.role === 'PATIENT' && (
          <PatientDashboard
            user={user}
            token={token!}
            isMetaMask={isMetaMask}
            walletAddress={walletAddress}
            contractAddresses={contractAddresses}
            refreshUserData={refreshUserData}
          />
        )}
        {user.role === 'HOSPITAL' && (
          <HospitalDashboard
            user={user}
            token={token!}
            isMetaMask={isMetaMask}
            walletAddress={walletAddress}
            contractAddresses={contractAddresses}
            refreshUserData={refreshUserData}
          />
        )}
        {user.role === 'INSURANCE' && (
          <InsuranceDashboard
            user={user}
            token={token!}
            isMetaMask={isMetaMask}
            walletAddress={walletAddress}
            contractAddresses={contractAddresses}
            refreshUserData={refreshUserData}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="py-6 border-t border-dark-border text-center text-xs text-slate-500">
        <p>&copy; {new Date().getFullYear()} MediShield. Securely Powered by Blockchain Smart Contracts & Solidity.</p>
      </footer>
    </div>
  );
}
