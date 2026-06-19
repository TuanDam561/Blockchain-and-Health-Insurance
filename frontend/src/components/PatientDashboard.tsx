import { useState, useEffect } from 'react';
import { Shield, Wallet, Activity, CreditCard, CheckCircle2, AlertTriangle, Cpu, RefreshCw } from 'lucide-react';
import { ethers } from 'ethers';
import { INSURANCE_POLICY_ABI } from '../contracts';

interface PatientDashboardProps {
  user: any;
  token: string;
  isMetaMask: boolean;
  walletAddress: string;
  contractAddresses: any;
  refreshUserData: () => void;
}

export default function PatientDashboard({ user, token, isMetaMask, walletAddress, contractAddresses, refreshUserData }: PatientDashboardProps) {
  const [activePolicy, setActivePolicy] = useState<any>(null);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [claims, setClaims] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [txLoading, setTxLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const plans = [
    { name: 'BASIC', price: '2.0', coverage: '70%', limit: '50 ETH', description: 'Essential coverage for general medical expenses.', color: 'from-blue-500/20 to-cyan-500/20 border-cyan-500/30' },
    { name: 'PREMIUM', price: '5.0', coverage: '80%', limit: '100 ETH', description: 'Optimal choice with standard claim coverage.', color: 'from-cyan-500/20 to-violet-500/20 border-violet-500/30' },
    { name: 'VIP', price: '10.0', coverage: '90%', limit: '200 ETH', description: 'Premium tier for complete health coverage.', color: 'from-violet-500/20 to-rose-500/20 border-rose-500/30' }
  ];

  useEffect(() => {
    fetchDashboardData();
  }, [token]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      // Fetch active policy
      const policyRes = await fetch('http://localhost:5000/api/policies/active', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const policyData = await policyRes.json();
      setActivePolicy(policyData.policy);

      // Fetch invoices
      const invoiceRes = await fetch('http://localhost:5000/api/invoices/list', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const invoiceData = await invoiceRes.json();
      setInvoices(invoiceData.invoices || []);

      // Fetch claims
      const claimRes = await fetch('http://localhost:5000/api/claims/list', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const claimData = await claimRes.json();
      setClaims(claimData.claims || []);
    } catch (err: any) {
      setError('Failed to fetch dashboard data: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleBuyPolicy = async (plan: any) => {
    setError(null);
    setSuccess(null);
    setTxLoading(`Purchasing ${plan.name} Plan...`);

    try {
      if (isMetaMask) {
        if (!(window as any).ethereum) throw new Error('MetaMask not detected');
        const provider = new ethers.BrowserProvider((window as any).ethereum);
        const signer = await provider.getSigner();

        const policyContract = new ethers.Contract(
          contractAddresses.insurancePolicy,
          INSURANCE_POLICY_ABI,
          signer
        );

        const limitWei = ethers.parseEther(plan.limit.split(' ')[0]);
        const coveragePercent = parseInt(plan.coverage);
        const planIndex = plan.name === 'BASIC' ? 1 : plan.name === 'PREMIUM' ? 2 : 3;

        const tx = await policyContract.purchasePolicy(
          walletAddress,
          planIndex,
          coveragePercent,
          limitWei,
          { value: ethers.parseEther(plan.price) }
        );
        
        await tx.wait();
      }

      const res = await fetch('http://localhost:5000/api/policies/buy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ planName: plan.name })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      setSuccess(`Successfully purchased the ${plan.name} insurance policy!`);
      fetchDashboardData();
      refreshUserData();
    } catch (err: any) {
      setError(err.message || 'Transaction failed');
    } finally {
      setTxLoading(null);
    }
  };

  return (
    <div className="space-y-8 relative">
      {/* Top Banner */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight text-white">Patient Dashboard</h2>
          <p className="text-slate-400 mt-1">Manage your health policies, invoices, and claims settlement.</p>
        </div>
        <button 
          onClick={fetchDashboardData}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-dark-card border border-dark-border text-sm text-slate-300 hover:text-white transition duration-200"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Data
        </button>
      </div>

      {/* Alerts */}
      {error && (
        <div className="p-4 rounded-xl border border-red-500/30 bg-red-500/10 text-red-200 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-200 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <span>{success}</span>
        </div>
      )}
      {txLoading && (
        <div className="p-4 rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-200 flex items-center gap-3">
          <Cpu className="w-5 h-5 text-blue-400 animate-spin flex-shrink-0" />
          <span>{txLoading}</span>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left / Active Policy Summary */}
        <div className="lg:col-span-1 space-y-6">
          <div className="glass-panel rounded-2xl p-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-6 opacity-5">
              <Shield className="w-36 h-36 text-blue-500" />
            </div>
            
            <h3 className="text-lg font-bold text-slate-300 flex items-center gap-2 mb-4">
              <Shield className="w-5 h-5 text-blue-400" />
              Active Coverage
            </h3>

            {activePolicy ? (
              <div className="space-y-4">
                <div>
                  <div className="text-sm text-slate-400">Current Plan</div>
                  <div className="text-2xl font-black text-white mt-1 tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">{activePolicy.planName}</div>
                </div>
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div className="bg-dark-bg/60 p-3 rounded-xl border border-dark-border/40">
                    <div className="text-xs text-slate-400">Coverage</div>
                    <div className="text-lg font-bold text-white mt-1">{activePolicy.coveragePercent}%</div>
                  </div>
                  <div className="bg-dark-bg/60 p-3 rounded-xl border border-dark-border/40">
                    <div className="text-xs text-slate-400">Max Limit</div>
                    <div className="text-lg font-bold text-white mt-1">{activePolicy.maxCoverage} ETH</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-500/10 p-2 rounded-lg border border-emerald-500/20">
                  <CheckCircle2 className="w-4 h-4" />
                  Policy active and secured
                </div>
              </div>
            ) : (
              <div className="space-y-4 text-center py-6">
                <AlertTriangle className="w-12 h-12 text-yellow-400 mx-auto" />
                <p className="text-slate-400 text-sm">You do not have an active insurance policy. Choose a plan to purchase coverage.</p>
              </div>
            )}
          </div>

          {/* Virtual Balance / MetaMask card */}
          <div className="glass-panel rounded-2xl p-6">
            <h3 className="text-lg font-bold text-slate-300 flex items-center gap-2 mb-4">
              <Wallet className="w-5 h-5 text-indigo-400" />
              Wallet Status
            </h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center p-3 rounded-xl bg-dark-bg/50 border border-dark-border/40">
                <span className="text-sm text-slate-400">Virtual ETH Balance</span>
                <span className="font-extrabold text-white">{user.balance.toFixed(2)} ETH</span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl bg-dark-bg/50 border border-dark-border/40">
                <span className="text-sm text-slate-400">Connected Network</span>
                <span className="text-xs font-mono bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded border border-blue-500/20">
                  {isMetaMask ? 'Hardhat Node' : 'Virtual Database'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right / Plans & Policies purchase */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-panel rounded-2xl p-6">
            <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
              <Activity className="w-5 h-5 text-cyan-400" />
              Available Insurance Plans
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {plans.map((plan) => (
                <div key={plan.name} className={`glass-panel p-5 rounded-2xl border flex flex-col justify-between glass-panel-hover bg-gradient-to-br ${plan.color}`}>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{plan.name}</span>
                      <span className="text-xs bg-blue-500/25 text-blue-300 px-2 py-0.5 rounded-full font-mono">{plan.price} ETH</span>
                    </div>
                    <div className="text-3xl font-extrabold text-white">{plan.coverage} <span className="text-xs text-slate-400 font-normal">coverage</span></div>
                    <p className="text-xs text-slate-300 leading-relaxed">{plan.description}</p>
                    <div className="text-xs text-slate-400 border-t border-slate-700/30 pt-2">Max Coverage: <strong className="text-white">{plan.limit}</strong></div>
                  </div>
                  <button
                    disabled={txLoading !== null}
                    onClick={() => handleBuyPolicy(plan)}
                    className="w-full mt-6 py-2 px-4 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white transition duration-200"
                  >
                    Select Plan
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Invoices and Claims tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Invoices List */}
        <div className="glass-panel rounded-2xl p-6">
          <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-cyan-400" />
            Medical Invoices
          </h3>
          <div className="overflow-x-auto animate-pulse-glow/10">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-dark-border text-slate-400">
                  <th className="pb-3 font-semibold">Hospital</th>
                  <th className="pb-3 font-semibold">Description</th>
                  <th className="pb-3 font-semibold">Amount</th>
                  <th className="pb-3 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-border/40">
                {invoices.length > 0 ? (
                  invoices.map((inv) => (
                    <tr key={inv.id} className="text-slate-300 hover:bg-dark-card/20 transition duration-150">
                      <td className="py-3 font-medium text-white">{inv.hospital?.name || `Hospital #${inv.hospitalId}`}</td>
                      <td className="py-3 max-w-[150px] truncate text-slate-400">{inv.description}</td>
                      <td className="py-3 font-mono font-bold">{inv.amount} ETH</td>
                      <td className="py-3 text-right">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          inv.status === 'PAID' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                          inv.status === 'CLAIM_SUBMITTED' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' :
                          'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                        }`}>
                          {inv.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">No medical invoices found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Claims List */}
        <div className="glass-panel rounded-2xl p-6">
          <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Activity className="w-5 h-5 text-violet-400" />
            Claims Status
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-dark-border text-slate-400">
                  <th className="pb-3 font-semibold">Claim ID</th>
                  <th className="pb-3 font-semibold">Total Amount</th>
                  <th className="pb-3 font-semibold">Share (Ins / Pat)</th>
                  <th className="pb-3 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-border/40">
                {claims.length > 0 ? (
                  claims.map((claim) => (
                    <tr key={claim.id} className="text-slate-300 hover:bg-dark-card/20 transition duration-150">
                      <td className="py-3 font-mono text-xs">#CLM-{claim.id}</td>
                      <td className="py-3 font-mono">{claim.amount} ETH</td>
                      <td className="py-3 font-mono text-xs text-slate-400">
                        {claim.insuranceShare !== null ? `${claim.insuranceShare.toFixed(2)}` : '--'} / {claim.patientShare !== null ? `${claim.patientShare.toFixed(2)}` : '--'} ETH
                      </td>
                      <td className="py-3 text-right">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          claim.status === 'PAID' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                          claim.status === 'APPROVED' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' :
                          claim.status === 'REJECTED' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                          'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                        }`}>
                          {claim.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">No insurance claims found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
