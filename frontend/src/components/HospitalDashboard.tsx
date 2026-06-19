import React, { useState, useEffect } from 'react';
import { FileText, Send, CreditCard, Activity, CheckCircle2, AlertTriangle, Cpu, RefreshCw } from 'lucide-react';
import { ethers } from 'ethers';
import { CLAIM_MANAGER_ABI } from '../contracts';

interface HospitalDashboardProps {
  user: any;
  token: string;
  isMetaMask: boolean;
  walletAddress: string;
  contractAddresses: any;
  refreshUserData: () => void;
}

export default function HospitalDashboard({ token, isMetaMask, walletAddress, contractAddresses }: HospitalDashboardProps) {
  const [patients, setPatients] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [claims, setClaims] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [txLoading, setTxLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form states
  const [patientEmail, setPatientEmail] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    fetchDashboardData();
  }, [token]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      // Fetch patients
      const patientRes = await fetch('http://localhost:5000/api/patients', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const patientData = await patientRes.json();
      setPatients(patientData.patients || []);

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

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!patientEmail || !amount || !description) {
      setError('Please fill in all invoice details.');
      return;
    }

    setTxLoading('Creating medical invoice...');

    try {
      const res = await fetch('http://localhost:5000/api/invoices/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          patientEmail,
          amount: parseFloat(amount),
          description
        })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      setSuccess('Invoice created successfully!');
      setPatientEmail('');
      setAmount('');
      setDescription('');
      fetchDashboardData();
    } catch (err: any) {
      setError(err.message || 'Failed to create invoice');
    } finally {
      setTxLoading(null);
    }
  };

  const handleSubmitClaim = async (invoice: any) => {
    setError(null);
    setSuccess(null);
    setTxLoading(`Submitting Claim for Invoice #${invoice.id}...`);

    try {
      if (isMetaMask) {
        if (!(window as any).ethereum) throw new Error('MetaMask not detected');
        const provider = new ethers.BrowserProvider((window as any).ethereum);
        const signer = await provider.getSigner();

        const claimContract = new ethers.Contract(
          contractAddresses.claimManager,
          CLAIM_MANAGER_ABI,
          signer
        );

        const amountWei = ethers.parseEther(invoice.amount.toString());
        const patientAddress = invoice.patient.walletAddress;
        
        if (!patientAddress) {
          throw new Error("Patient has not linked their MetaMask wallet. Cannot submit on-chain claim.");
        }

        const tx = await claimContract.submitClaim(
          invoice.id,
          patientAddress,
          walletAddress,
          amountWei
        );

        await tx.wait();
      }

      const res = await fetch('http://localhost:5000/api/claims/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ invoiceId: invoice.id })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      setSuccess(`Claim for invoice #${invoice.id} submitted to insurance company!`);
      fetchDashboardData();
    } catch (err: any) {
      setError(err.message || 'Failed to submit claim');
    } finally {
      setTxLoading(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Banner */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight text-white">Hospital Dashboard</h2>
          <p className="text-slate-400 mt-1">Issue digital invoices to patients and settle claims directly.</p>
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
        
        {/* Issue Invoice Form (Left) */}
        <div className="lg:col-span-1">
          <div className="glass-panel rounded-2xl p-6 relative overflow-hidden">
            <h3 className="text-lg font-bold text-slate-300 flex items-center gap-2 mb-6">
              <FileText className="w-5 h-5 text-blue-400" />
              Create Medical Invoice
            </h3>

            <form onSubmit={handleCreateInvoice} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Patient Select</label>
                <div className="relative">
                  <select
                    value={patientEmail}
                    onChange={(e) => setPatientEmail(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-dark-border bg-dark-bg/60 text-slate-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="">-- Choose Patient --</option>
                    {patients.map(p => (
                      <option key={p.id} value={p.email}>{p.name} ({p.email})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Invoice Amount (ETH)</label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="e.g. 5.50"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-dark-border bg-dark-bg/60 text-slate-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Diagnosis / Treatment Description</label>
                <textarea
                  rows={3}
                  placeholder="Describe treatment diagnostics..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-dark-border bg-dark-bg/60 text-slate-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={txLoading !== null}
                className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 font-bold text-white transition duration-200 flex items-center justify-center gap-2 mt-4"
              >
                <Send className="w-4 h-4" />
                Issue Invoice
              </button>
            </form>
          </div>
        </div>

        {/* Right Columns: Invoices Management & Submitting Claims */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Active Invoices needing claims */}
          <div className="glass-panel rounded-2xl p-6">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-indigo-400" />
              Invoices & Claim Submissions
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-dark-border text-slate-400">
                    <th className="pb-3 font-semibold">Invoice ID</th>
                    <th className="pb-3 font-semibold">Patient</th>
                    <th className="pb-3 font-semibold">Amount</th>
                    <th className="pb-3 font-semibold">Status</th>
                    <th className="pb-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dark-border/40">
                  {invoices.length > 0 ? (
                    invoices.map((inv) => (
                      <tr key={inv.id} className="text-slate-300 hover:bg-dark-card/20 transition duration-150">
                        <td className="py-3 font-mono text-xs">#INV-{inv.id}</td>
                        <td className="py-3 font-medium text-white">
                          <div>{inv.patient?.name}</div>
                          <div className="text-xs text-slate-500 font-mono truncate max-w-[150px]">{inv.patient?.email}</div>
                        </td>
                        <td className="py-3 font-mono font-bold">{inv.amount} ETH</td>
                        <td className="py-3">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            inv.status === 'PAID' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                            inv.status === 'CLAIM_SUBMITTED' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' :
                            'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                          }`}>
                            {inv.status}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          {inv.status === 'UNPAID' ? (
                            <button
                              onClick={() => handleSubmitClaim(inv)}
                              disabled={txLoading !== null}
                              className="px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600 text-blue-400 hover:text-white border border-blue-500/30 text-xs font-bold transition duration-200"
                            >
                              Submit Claim
                            </button>
                          ) : (
                            <span className="text-xs text-slate-500 font-medium">Claims Handled</span>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">No invoices issued yet. Use the left form to create one.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Settled/Submitted Claims Table */}
          <div className="glass-panel rounded-2xl p-6">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <Activity className="w-5 h-5 text-violet-400" />
              Claims Settlement History
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-dark-border text-slate-400">
                    <th className="pb-3 font-semibold">Claim ID</th>
                    <th className="pb-3 font-semibold">Patient</th>
                    <th className="pb-3 font-semibold">Total Claim</th>
                    <th className="pb-3 font-semibold">Status</th>
                    <th className="pb-3 font-semibold text-right">Settled Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dark-border/40">
                  {claims.length > 0 ? (
                    claims.map((claim) => (
                      <tr key={claim.id} className="text-slate-300 hover:bg-dark-card/20 transition duration-150">
                        <td className="py-3 font-mono text-xs">#CLM-{claim.id}</td>
                        <td className="py-3 text-white">{claim.patient?.name || `Patient #${claim.patientId}`}</td>
                        <td className="py-3 font-mono font-bold">{claim.amount} ETH</td>
                        <td className="py-3">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            claim.status === 'PAID' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                            claim.status === 'APPROVED' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' :
                            claim.status === 'REJECTED' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                            'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                          }`}>
                            {claim.status}
                          </span>
                        </td>
                        <td className="py-3 text-right text-xs text-slate-400 font-mono">
                          {claim.resolvedAt ? new Date(claim.resolvedAt).toLocaleDateString() : 'Pending Approval'}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">No claims logs found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
