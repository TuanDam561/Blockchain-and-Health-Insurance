import { useState, useEffect } from 'react';
import { ShieldAlert, CheckCircle2, AlertTriangle, Cpu, RefreshCw, DollarSign, ChevronRight } from 'lucide-react';
import { ethers } from 'ethers';
import { CLAIM_MANAGER_ABI } from '../contracts';

interface InsuranceDashboardProps {
  user: any;
  token: string;
  isMetaMask: boolean;
  walletAddress: string;
  contractAddresses: any;
  refreshUserData: () => void;
}

export default function InsuranceDashboard({ user, token, isMetaMask, contractAddresses, refreshUserData }: InsuranceDashboardProps) {
  const [claims, setClaims] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [txLoading, setTxLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboardData();
  }, [token]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const claimRes = await fetch('http://localhost:5000/api/claims/list', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const claimData = await claimRes.json();
      setClaims(claimData.claims || []);
    } catch (err: any) {
      setError('Failed to fetch claims: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReviewClaim = async (claimId: number, action: 'APPROVED' | 'REJECTED') => {
    setError(null);
    setSuccess(null);
    setTxLoading(`${action === 'APPROVED' ? 'Approving' : 'Rejecting'} Claim #${claimId}...`);

    try {
      const claim = claims.find(c => c.id === claimId);
      if (!claim) throw new Error('Claim not found');

      if (isMetaMask && action === 'APPROVED') {
        if (!(window as any).ethereum) throw new Error('MetaMask not detected');
        const provider = new ethers.BrowserProvider((window as any).ethereum);
        const signer = await provider.getSigner();

        const claimContract = new ethers.Contract(
          contractAddresses.claimManager,
          CLAIM_MANAGER_ABI,
          signer
        );

        const insShareWei = ethers.parseEther(claim.insuranceShare.toString());
        const patShareWei = ethers.parseEther(claim.patientShare.toString());

        const tx = await claimContract.reviewClaim(
          claimId,
          1, // Approved
          insShareWei,
          patShareWei
        );

        await tx.wait();
      }

      const res = await fetch('http://localhost:5000/api/claims/review', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ claimId, action })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      setSuccess(`Claim #${claimId} has been successfully ${action.toLowerCase()}!`);
      fetchDashboardData();
    } catch (err: any) {
      setError(err.message || 'Failed to review claim');
    } finally {
      setTxLoading(null);
    }
  };

  const handleExecutePayout = async (claim: any) => {
    setError(null);
    setSuccess(null);
    setTxLoading(`Executing Smart Contract Payout for Claim #${claim.id}...`);

    try {
      let txHash = null;

      if (isMetaMask) {
        if (!(window as any).ethereum) throw new Error('MetaMask not detected');
        const provider = new ethers.BrowserProvider((window as any).ethereum);
        const signer = await provider.getSigner();

        const claimContract = new ethers.Contract(
          contractAddresses.claimManager,
          CLAIM_MANAGER_ABI,
          signer
        );

        const hospitalWallet = claim.hospital.walletAddress;
        if (!hospitalWallet) {
          throw new Error('Hospital has not linked their wallet address. Cannot pay on-chain.');
        }

        const tx = await claimContract.executePayment(
          claim.id,
          hospitalWallet,
          { value: ethers.parseEther(claim.insuranceShare.toString()) }
        );

        const receipt = await tx.wait();
        txHash = receipt.hash;
      }

      const res = await fetch('http://localhost:5000/api/claims/pay', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ claimId: claim.id, txHash })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      setSuccess(`Claim #${claim.id} payment of ${claim.insuranceShare} ETH executed and settled!`);
      fetchDashboardData();
      refreshUserData();
    } catch (err: any) {
      setError(err.message || 'Payment execution failed');
    } finally {
      setTxLoading(null);
    }
  };

  const pendingClaims = claims.filter(c => c.status === 'PENDING');
  const approvedClaims = claims.filter(c => c.status === 'APPROVED');
  const settledClaims = claims.filter(c => c.status === 'PAID' || c.status === 'REJECTED');

  return (
    <div className="space-y-8">
      {/* Top Banner */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight text-white">Insurance Dashboard</h2>
          <p className="text-slate-400 mt-1">Review pending claims and execute Solidity-backed payouts to hospitals.</p>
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

      {/* Quick Summary Info */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-panel p-5 rounded-2xl bg-gradient-to-br from-blue-500/10 to-indigo-500/10 border-blue-500/20">
          <div className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Virtual Fund Balance</div>
          <div className="text-3xl font-black text-white mt-2">{user.balance.toFixed(2)} ETH</div>
        </div>
        <div className="glass-panel p-5 rounded-2xl bg-gradient-to-br from-cyan-500/10 to-blue-500/10 border-cyan-500/20">
          <div className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Claims Pending Review</div>
          <div className="text-3xl font-black text-cyan-400 mt-2">{pendingClaims.length}</div>
        </div>
        <div className="glass-panel p-5 rounded-2xl bg-gradient-to-br from-violet-500/10 to-rose-500/10 border-violet-500/20">
          <div className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Settlements Pending Payout</div>
          <div className="text-3xl font-black text-indigo-400 mt-2">{approvedClaims.length}</div>
        </div>
      </div>

      {/* Pending Claims Review Section */}
      <div className="glass-panel rounded-2xl p-6">
        <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-cyan-400" />
          Claims Requiring Review
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-dark-border text-slate-400">
                <th className="pb-3 font-semibold">Claim ID</th>
                <th className="pb-3 font-semibold">Hospital</th>
                <th className="pb-3 font-semibold">Patient Name</th>
                <th className="pb-3 font-semibold">Total Amount</th>
                <th className="pb-3 font-semibold">Calculated Shares (Ins / Pat)</th>
                <th className="pb-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border/40">
              {pendingClaims.length > 0 ? (
                pendingClaims.map((claim) => (
                  <tr key={claim.id} className="text-slate-300 hover:bg-dark-card/20 transition duration-150">
                    <td className="py-4 font-mono text-xs">#CLM-{claim.id}</td>
                    <td className="py-4 text-white font-medium">{claim.hospital?.name}</td>
                    <td className="py-4">{claim.patient?.name}</td>
                    <td className="py-4 font-mono font-bold">{claim.amount} ETH</td>
                    <td className="py-4 font-mono text-xs">
                      <span className="text-cyan-400 font-bold">{claim.insuranceShare?.toFixed(2)} ETH</span> / <span className="text-indigo-400 font-bold">{claim.patientShare?.toFixed(2)} ETH</span>
                    </td>
                    <td className="py-4 text-right space-x-2">
                      <button
                        onClick={() => handleReviewClaim(claim.id, 'APPROVED')}
                        disabled={txLoading !== null}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-500/20 text-xs font-bold transition duration-200"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => handleReviewClaim(claim.id, 'REJECTED')}
                        disabled={txLoading !== null}
                        className="px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/20 text-xs font-bold transition duration-200"
                      >
                        Reject
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">No claims pending review.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Approved Claims ready for Settlement Payout */}
      <div className="glass-panel rounded-2xl p-6">
        <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
          <DollarSign className="w-5 h-5 text-indigo-400" />
          Pending Smart Contract Payouts
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-dark-border text-slate-400">
                <th className="pb-3 font-semibold">Claim ID</th>
                <th className="pb-3 font-semibold">Hospital Name</th>
                <th className="pb-3 font-semibold">Total Amount</th>
                <th className="pb-3 font-semibold">Insurance Payout Share</th>
                <th className="pb-3 font-semibold text-right">Settlement Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border/40">
              {approvedClaims.length > 0 ? (
                approvedClaims.map((claim) => (
                  <tr key={claim.id} className="text-slate-300 hover:bg-dark-card/20 transition duration-150">
                    <td className="py-4 font-mono text-xs">#CLM-{claim.id}</td>
                    <td className="py-4 text-white font-medium">{claim.hospital?.name}</td>
                    <td className="py-4 font-mono">{claim.amount} ETH</td>
                    <td className="py-4 font-mono font-bold text-emerald-400">{claim.insuranceShare} ETH</td>
                    <td className="py-4 text-right">
                      <button
                        onClick={() => handleExecutePayout(claim)}
                        disabled={txLoading !== null}
                        className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition duration-200 flex items-center gap-1 ml-auto"
                      >
                        Execute Payout
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">No approved claims awaiting payout.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Settle History Logs */}
      <div className="glass-panel rounded-2xl p-6">
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          Claims History & Audit Trail
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-dark-border text-slate-400">
                <th className="pb-3 font-semibold">Claim ID</th>
                <th className="pb-3 font-semibold">Patient Name</th>
                <th className="pb-3 font-semibold">Total Amount</th>
                <th className="pb-3 font-semibold">Status</th>
                <th className="pb-3 font-semibold text-right">On-chain Tx Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border/40">
              {settledClaims.length > 0 ? (
                settledClaims.map((claim) => (
                  <tr key={claim.id} className="text-slate-300 hover:bg-dark-card/20 transition duration-150">
                    <td className="py-3 font-mono text-xs">#CLM-{claim.id}</td>
                    <td className="py-3 text-white">{claim.patient?.name}</td>
                    <td className="py-3 font-mono">{claim.amount} ETH</td>
                    <td className="py-3">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        claim.status === 'PAID' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                        claim.status === 'REJECTED' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                        'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                      }`}>
                        {claim.status}
                      </span>
                    </td>
                    <td className="py-3 text-right font-mono text-xs text-blue-400 max-w-[200px] truncate">
                      {claim.txHash ? (
                        <span title={claim.txHash}>{claim.txHash}</span>
                      ) : (
                        <span className="text-slate-500">Virtual Settlement</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">No settled history logs found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
