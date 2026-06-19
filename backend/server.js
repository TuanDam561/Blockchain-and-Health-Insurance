const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();
const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'insurance-blockchain-secret-key-12345';

app.use(cors());
app.use(express.json());

// Middleware to authenticate JWT
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access token missing' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = user;
    next();
  });
};

// 1. Auth Endpoints
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password || !role) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ error: 'Email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Set default balance based on role
    let balance = 0;
    if (role === 'PATIENT') balance = 100.0;
    else if (role === 'HOSPITAL') balance = 500.0;
    else if (role === 'INSURANCE') balance = 1000.0;

    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role,
        wallet: {
          create: { balance }
        }
      },
      include: { wallet: true }
    });

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '24h' });
    res.status(201).json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, balance: user.wallet.balance } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({
      where: { email },
      include: { wallet: true }
    });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, balance: user.wallet?.balance || 0, walletAddress: user.walletAddress } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { wallet: true }
    });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role, balance: user.wallet?.balance || 0, walletAddress: user.walletAddress } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update MetaMask Address
app.post('/api/auth/update-wallet', authenticateToken, async (req, res) => {
  try {
    const { walletAddress } = req.body;
    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { walletAddress }
    });
    res.json({ success: true, walletAddress: user.walletAddress });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Wallet Endpoints
app.get('/api/wallet/balance', authenticateToken, async (req, res) => {
  try {
    const wallet = await prisma.wallet.findUnique({ where: { userId: req.user.id } });
    if (!wallet) return res.status(404).json({ error: 'Wallet not found' });
    res.json({ balance: wallet.balance });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Policies Endpoints
app.post('/api/policies/buy', authenticateToken, async (req, res) => {
  try {
    const { planName } = req.body; // BASIC, PREMIUM, VIP
    if (req.user.role !== 'PATIENT') return res.status(403).json({ error: 'Only patients can buy policies' });

    let price = 0;
    let coveragePercent = 0;
    let maxCoverage = 0;

    if (planName === 'BASIC') {
      price = 2.0;
      coveragePercent = 70.0;
      maxCoverage = 50.0;
    } else if (planName === 'PREMIUM') {
      price = 5.0;
      coveragePercent = 80.0;
      maxCoverage = 100.0;
    } else if (planName === 'VIP') {
      price = 10.0;
      coveragePercent = 90.0;
      maxCoverage = 200.0;
    } else {
      return res.status(400).json({ error: 'Invalid plan name' });
    }

    // Check virtual wallet balance
    const wallet = await prisma.wallet.findUnique({ where: { userId: req.user.id } });
    if (wallet.balance < price) {
      return res.status(400).json({ error: 'Insufficient virtual wallet balance' });
    }

    // Deduct patient balance
    await prisma.wallet.update({
      where: { userId: req.user.id },
      data: { balance: { decrement: price } }
    });

    // Deactivate previous active policies
    await prisma.policy.updateMany({
      where: { patientId: req.user.id, status: 'ACTIVE' },
      data: { status: 'EXPIRED' }
    });

    // Create new policy
    const policy = await prisma.policy.create({
      data: {
        patientId: req.user.id,
        planName,
        coveragePercent,
        maxCoverage,
        status: 'ACTIVE'
      }
    });

    // Log transaction
    await prisma.transaction.create({
      data: {
        fromId: req.user.id,
        amount: price,
        type: 'BUY_POLICY',
        fromRole: 'PATIENT'
      }
    });

    res.status(201).json({ success: true, policy });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/policies/active', authenticateToken, async (req, res) => {
  try {
    const targetPatientId = req.user.role === 'PATIENT' ? req.user.id : parseInt(req.query.patientId);
    if (!targetPatientId) {
      return res.status(400).json({ error: 'patientId is required for non-patient query' });
    }
    const policy = await prisma.policy.findFirst({
      where: { patientId: targetPatientId, status: 'ACTIVE' }
    });
    res.json({ policy });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Invoices Endpoints
app.post('/api/invoices/create', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'HOSPITAL') return res.status(403).json({ error: 'Only hospitals can create invoices' });
    const { patientEmail, amount, description } = req.body;

    const patient = await prisma.user.findUnique({ where: { email: patientEmail } });
    if (!patient || patient.role !== 'PATIENT') {
      return res.status(404).json({ error: 'Patient not found' });
    }

    const invoice = await prisma.invoice.create({
      data: {
        patientId: patient.id,
        hospitalId: req.user.id,
        amount: parseFloat(amount),
        description,
        status: 'UNPAID'
      }
    });

    res.status(201).json({ success: true, invoice });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/invoices/list', authenticateToken, async (req, res) => {
  try {
    let invoices = [];
    if (req.user.role === 'HOSPITAL') {
      invoices = await prisma.invoice.findMany({
        where: { hospitalId: req.user.id },
        include: { patient: true }
      });
    } else if (req.user.role === 'PATIENT') {
      invoices = await prisma.invoice.findMany({
        where: { patientId: req.user.id },
        include: { hospital: true }
      });
    } else {
      invoices = await prisma.invoice.findMany({
        include: { patient: true, hospital: true }
      });
    }
    res.json({ invoices });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// List Patients (for Hospital invoice creation autocomplete)
app.get('/api/patients', authenticateToken, async (req, res) => {
  try {
    const patients = await prisma.user.findMany({
      where: { role: 'PATIENT' },
      select: { id: true, name: true, email: true }
    });
    res.json({ patients });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. Claims Endpoints
app.post('/api/claims/submit', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'HOSPITAL') return res.status(403).json({ error: 'Only hospitals can submit claims' });
    const { invoiceId } = req.body;

    const invoice = await prisma.invoice.findUnique({
      where: { id: parseInt(invoiceId) }
    });

    if (!invoice || invoice.hospitalId !== req.user.id) {
      return res.status(404).json({ error: 'Invoice not found or unauthorized' });
    }

    if (invoice.status !== 'UNPAID') {
      return res.status(400).json({ error: 'Claim already submitted or paid' });
    }

    // Calculate initial shares for simulation
    const activePolicy = await prisma.policy.findFirst({
      where: { patientId: invoice.patientId, status: 'ACTIVE' }
    });

    let insuranceShare = 0;
    let patientShare = invoice.amount;

    if (activePolicy) {
      const targetInsuranceShare = invoice.amount * (activePolicy.coveragePercent / 100.0);
      if (targetInsuranceShare > activePolicy.maxCoverage) {
        insuranceShare = activePolicy.maxCoverage;
        patientShare = invoice.amount - activePolicy.maxCoverage;
      } else {
        insuranceShare = targetInsuranceShare;
        patientShare = invoice.amount - targetInsuranceShare;
      }
    }

    // Create Claim record
    const claim = await prisma.claim.create({
      data: {
        invoiceId: invoice.id,
        patientId: invoice.patientId,
        hospitalId: invoice.hospitalId,
        amount: invoice.amount,
        insuranceShare,
        patientShare,
        status: 'PENDING'
      }
    });

    // Update invoice status
    await prisma.invoice.update({
      where: { id: invoice.id },
      data: { status: 'CLAIM_SUBMITTED' }
    });

    res.status(201).json({ success: true, claim });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/claims/list', authenticateToken, async (req, res) => {
  try {
    let claims = [];
    const includeOption = {
      invoice: true,
      patient: true,
      hospital: true
    };

    if (req.user.role === 'HOSPITAL') {
      claims = await prisma.claim.findMany({
        where: { hospitalId: req.user.id },
        include: includeOption
      });
    } else if (req.user.role === 'PATIENT') {
      claims = await prisma.claim.findMany({
        where: { patientId: req.user.id },
        include: includeOption
      });
    } else {
      claims = await prisma.claim.findMany({
        include: includeOption
      });
    }
    res.json({ claims });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/claims/review', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'INSURANCE') return res.status(403).json({ error: 'Only insurance companies can review claims' });
    const { claimId, action } = req.body; // APPROVED or REJECTED

    const claim = await prisma.claim.findUnique({
      where: { id: parseInt(claimId) },
      include: { patient: true }
    });

    if (!claim || claim.status !== 'PENDING') {
      return res.status(404).json({ error: 'Pending claim not found' });
    }

    if (action === 'REJECTED') {
      const updatedClaim = await prisma.claim.update({
        where: { id: claim.id },
        data: {
          status: 'REJECTED',
          resolvedAt: new Date()
        }
      });
      await prisma.invoice.update({
        where: { id: claim.invoiceId },
        data: { status: 'UNPAID' } // Revert back to unpaid
      });
      return res.json({ success: true, claim: updatedClaim });
    }

    // Else if APPROVED, finalize calculations
    const activePolicy = await prisma.policy.findFirst({
      where: { patientId: claim.patientId, status: 'ACTIVE' }
    });

    let insuranceShare = 0;
    let patientShare = claim.amount;

    if (activePolicy) {
      const targetInsuranceShare = claim.amount * (activePolicy.coveragePercent / 100.0);
      if (targetInsuranceShare > activePolicy.maxCoverage) {
        insuranceShare = activePolicy.maxCoverage;
        patientShare = claim.amount - activePolicy.maxCoverage;
      } else {
        insuranceShare = targetInsuranceShare;
        patientShare = claim.amount - targetInsuranceShare;
      }
    }

    const updatedClaim = await prisma.claim.update({
      where: { id: claim.id },
      data: {
        status: 'APPROVED',
        insuranceShare,
        patientShare,
        resolvedAt: new Date()
      }
    });

    res.json({ success: true, claim: updatedClaim });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Settle Claims Payment (Virtual Wallet version)
app.post('/api/claims/pay', authenticateToken, async (req, res) => {
  try {
    const { claimId, txHash } = req.body;
    
    const claim = await prisma.claim.findUnique({
      where: { id: parseInt(claimId) },
      include: { invoice: true }
    });

    if (!claim || claim.status !== 'APPROVED') {
      return res.status(404).json({ error: 'Approved claim not found' });
    }

    // If txHash is provided, this is a MetaMask execution sync
    if (txHash) {
      const updatedClaim = await prisma.claim.update({
        where: { id: claim.id },
        data: {
          status: 'PAID',
          txHash
        }
      });
      await prisma.invoice.update({
        where: { id: claim.invoiceId },
        data: { status: 'PAID' }
      });
      return res.json({ success: true, claim: updatedClaim });
    }

    // Otherwise, virtual wallet settlement
    // Find Insurance User
    const insuranceUser = await prisma.user.findFirst({
      where: { role: 'INSURANCE' },
      include: { wallet: true }
    });

    const patientWallet = await prisma.wallet.findUnique({
      where: { userId: claim.patientId }
    });

    if (!insuranceUser || !insuranceUser.wallet) {
      return res.status(400).json({ error: 'Insurance company wallet not found' });
    }

    if (insuranceUser.wallet.balance < claim.insuranceShare) {
      return res.status(400).json({ error: 'Insurance company has insufficient virtual balance' });
    }

    if (patientWallet.balance < claim.patientShare) {
      return res.status(400).json({ error: 'Patient has insufficient virtual balance to cover their share' });
    }

    // Execute transfers in Prisma
    await prisma.$transaction([
      // Deduct Insurance
      prisma.wallet.update({
        where: { userId: insuranceUser.id },
        data: { balance: { decrement: claim.insuranceShare } }
      }),
      // Deduct Patient
      prisma.wallet.update({
        where: { userId: claim.patientId },
        data: { balance: { decrement: claim.patientShare } }
      }),
      // Add Hospital
      prisma.wallet.update({
        where: { userId: claim.hospitalId },
        data: { balance: { increment: claim.amount } }
      }),
      // Update Claim
      prisma.claim.update({
        where: { id: claim.id },
        data: { status: 'PAID' }
      }),
      // Update Invoice
      prisma.invoice.update({
        where: { id: claim.invoiceId },
        data: { status: 'PAID' }
      }),
      // Log Transactions
      prisma.transaction.create({
        data: {
          fromId: insuranceUser.id,
          toId: claim.hospitalId,
          amount: claim.insuranceShare,
          type: 'CLAIM_PAYMENT_INSURANCE',
          fromRole: 'INSURANCE',
          toRole: 'HOSPITAL'
        }
      }),
      prisma.transaction.create({
        data: {
          fromId: claim.patientId,
          toId: claim.hospitalId,
          amount: claim.patientShare,
          type: 'CLAIM_PAYMENT_PATIENT',
          fromRole: 'PATIENT',
          toRole: 'HOSPITAL'
        }
      })
    ]);

    const updatedClaim = await prisma.claim.findUnique({ where: { id: claim.id } });
    res.json({ success: true, claim: updatedClaim });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Transactions Endpoints
app.get('/api/transactions/list', authenticateToken, async (req, res) => {
  try {
    let transactions = [];
    if (req.user.role === 'PATIENT') {
      transactions = await prisma.transaction.findMany({
        where: { OR: [{ fromId: req.user.id }, { toId: req.user.id }] },
        orderBy: { timestamp: 'desc' }
      });
    } else if (req.user.role === 'HOSPITAL') {
      transactions = await prisma.transaction.findMany({
        where: { toId: req.user.id },
        orderBy: { timestamp: 'desc' }
      });
    } else {
      transactions = await prisma.transaction.findMany({
        orderBy: { timestamp: 'desc' }
      });
    }
    res.json({ transactions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get Contracts Addresses Info
app.get('/api/contracts/addresses', (req, res) => {
  const filePath = path.join(__dirname, '../blockchain/build-info/deployed-addresses.json');
  if (fs.existsSync(filePath)) {
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      return res.json(data);
    } catch (err) {
      return res.status(500).json({ error: 'Error reading deployment addresses' });
    }
  }
  // Return default/local Hardhat addresses
  res.json({
    warning: "Contracts not yet deployed to Hardhat",
    insurancePolicy: "0x5FbDB2315678afecb367f032d93F642f64180aa3",
    claimManager: "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512"
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
