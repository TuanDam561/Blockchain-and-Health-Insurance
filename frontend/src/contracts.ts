export const INSURANCE_POLICY_ABI = [
  "function purchasePolicy(address _patient, uint8 _planType, uint256 _coveragePercent, uint256 _maxCoverage) external payable",
  "function getPolicy(address _patient) external view returns (uint256 policyId, uint8 planType, uint256 coveragePercent, uint256 maxCoverage, bool isActive)",
  "function deactivatePolicy(address _patient) external",
  "event PolicyPurchased(address indexed patient, uint256 policyId, uint8 planType, uint256 coveragePercent, uint256 maxCoverage)"
];

export const CLAIM_MANAGER_ABI = [
  "function submitClaim(uint256 _invoiceId, address _patient, address _hospital, uint256 _invoiceAmount) external returns (uint256)",
  "function reviewClaim(uint256 _claimId, uint8 _status, uint256 _insuranceShare, uint256 _patientShare) external",
  "function executePayment(uint256 _claimId, address _hospital) external payable",
  "function claims(uint256) external view returns (uint256 claimId, uint256 invoiceId, address patient, address hospital, uint256 invoiceAmount, uint256 insuranceShare, uint256 patientShare, uint8 status, uint256 createdAt, uint256 resolvedAt)",
  "event ClaimSubmitted(uint256 indexed claimId, uint256 indexed invoiceId, address indexed patient, address hospital, uint256 invoiceAmount)",
  "event ClaimReviewed(uint256 indexed claimId, uint8 status, uint256 insuranceShare, uint256 patientShare)",
  "event ClaimPaid(uint256 indexed claimId, uint256 insuranceShare, uint256 patientShare, uint256 amountPaidToHospital)"
];
