import { expect } from "chai";
import hre from "hardhat";

describe("Claims System", function () {
  let policyContract;
  let claimContract;
  let owner;
  let insuranceCompany;
  let hospital;
  let patient;

  before(async function () {
    [owner, insuranceCompany, hospital, patient] = await hre.ethers.getSigners();

    const InsurancePolicy = await hre.ethers.getContractFactory("InsurancePolicy");
    policyContract = await InsurancePolicy.deploy();
    await policyContract.waitForDeployment();
    const policyAddress = await policyContract.getAddress();

    const ClaimManager = await hre.ethers.getContractFactory("ClaimManager");
    claimContract = await ClaimManager.deploy(policyAddress, insuranceCompany.address);
    await claimContract.waitForDeployment();
  });

  it("Should allow a patient to buy a policy on-chain", async function () {
    const planType = 2; // PREMIUM
    const coveragePercent = 80;
    const maxCoverage = hre.ethers.parseEther("100");
    const price = hre.ethers.parseEther("5");

    await expect(
      policyContract.connect(patient).purchasePolicy(patient.address, planType, coveragePercent, maxCoverage, { value: price })
    ).to.emit(policyContract, "PolicyPurchased");

    const p = await policyContract.getPolicy(patient.address);
    expect(p.policyId).to.equal(1);
    expect(p.planType).to.equal(planType);
    expect(p.coveragePercent).to.equal(coveragePercent);
    expect(p.maxCoverage).to.equal(maxCoverage);
    expect(p.isActive).to.equal(true);
  });

  it("Should allow the hospital to submit a claim", async function () {
    const invoiceId = 1;
    const amount = hre.ethers.parseEther("50");

    await expect(
      claimContract.connect(hospital).submitClaim(invoiceId, patient.address, hospital.address, amount)
    ).to.emit(claimContract, "ClaimSubmitted");

    const claim = await claimContract.claims(1);
    expect(claim.invoiceId).to.equal(invoiceId);
    expect(claim.patient).to.equal(patient.address);
    expect(claim.hospital).to.equal(hospital.address);
    expect(claim.invoiceAmount).to.equal(amount);
    expect(claim.status).to.equal(0); // PENDING
  });

  it("Should allow the insurance company to review the claim", async function () {
    const claimId = 1;
    const insShare = hre.ethers.parseEther("40");
    const patShare = hre.ethers.parseEther("10");

    await expect(
      claimContract.connect(insuranceCompany).reviewClaim(claimId, 1, insShare, patShare)
    ).to.emit(claimContract, "ClaimReviewed");

    const claim = await claimContract.claims(1);
    expect(claim.status).to.equal(1); // APPROVED
    expect(claim.insuranceShare).to.equal(insShare);
    expect(claim.patientShare).to.equal(patShare);
  });

  it("Should execute payout and transfer ETH to the hospital", async function () {
    const claimId = 1;
    const insShare = hre.ethers.parseEther("40");

    const initialHospitalBal = await hre.ethers.provider.getBalance(hospital.address);
    
    await expect(
      claimContract.connect(insuranceCompany).executePayment(claimId, hospital.address, { value: insShare })
    ).to.emit(claimContract, "ClaimPaid");

    const claim = await claimContract.claims(1);
    expect(claim.status).to.equal(3); // PAID

    const finalHospitalBal = await hre.ethers.provider.getBalance(hospital.address);
    expect(finalHospitalBal).to.equal(initialHospitalBal + insShare);
  });
});
