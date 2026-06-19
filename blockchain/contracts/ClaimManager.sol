// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./InsurancePolicy.sol";

contract ClaimManager {
    address public owner;
    address public insuranceCompany;
    InsurancePolicy public policyContract;

    enum ClaimStatus { PENDING, APPROVED, REJECTED, PAID }

    struct Claim {
        uint256 claimId;
        uint256 invoiceId;
        address patient;
        address hospital;
        uint256 invoiceAmount; // in Wei
        uint256 insuranceShare; // in Wei
        uint256 patientShare; // in Wei
        ClaimStatus status;
        uint256 createdAt;
        uint256 resolvedAt;
    }

    mapping(uint256 => Claim) public claims;
    uint256 public nextClaimId = 1;

    event ClaimSubmitted(uint256 indexed claimId, uint256 indexed invoiceId, address indexed patient, address hospital, uint256 invoiceAmount);
    event ClaimReviewed(uint256 indexed claimId, ClaimStatus status, uint256 insuranceShare, uint256 patientShare);
    event ClaimPaid(uint256 indexed claimId, uint256 insuranceShare, uint256 patientShare, uint256 amountPaidToHospital);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can perform this action");
        _;
    }

    modifier onlyInsurance() {
        require(msg.sender == insuranceCompany || msg.sender == owner, "Only insurance company or owner can perform this action");
        _;
    }

    constructor(address _policyContractAddress, address _insuranceCompany) {
        owner = msg.sender;
        policyContract = InsurancePolicy(_policyContractAddress);
        insuranceCompany = _insuranceCompany;
    }

    function setInsuranceCompany(address _insuranceCompany) external onlyOwner {
        insuranceCompany = _insuranceCompany;
    }

    function submitClaim(uint256 _invoiceId, address _patient, address _hospital, uint256 _invoiceAmount) external returns (uint256) {
        claims[nextClaimId] = Claim({
            claimId: nextClaimId,
            invoiceId: _invoiceId,
            patient: _patient,
            hospital: _hospital,
            invoiceAmount: _invoiceAmount,
            insuranceShare: 0,
            patientShare: 0,
            status: ClaimStatus.PENDING,
            createdAt: block.timestamp,
            resolvedAt: 0
        });

        emit ClaimSubmitted(nextClaimId, _invoiceId, _patient, _hospital, _invoiceAmount);
        uint256 submittedId = nextClaimId;
        nextClaimId++;
        return submittedId;
    }

    function reviewClaim(uint256 _claimId, uint8 _status, uint256 _insuranceShare, uint256 _patientShare) external onlyInsurance {
        Claim storage claim = claims[_claimId];
        require(claim.status == ClaimStatus.PENDING, "Claim is not pending");
        require(_status == 1 || _status == 2, "Status must be Approved (1) or Rejected (2)");

        claim.status = ClaimStatus(_status);
        claim.insuranceShare = _insuranceShare;
        claim.patientShare = _patientShare;
        claim.resolvedAt = block.timestamp;

        emit ClaimReviewed(_claimId, claim.status, _insuranceShare, _patientShare);
    }

    function executePayment(uint256 _claimId, address payable _hospital) external payable {
        Claim storage claim = claims[_claimId];
        require(claim.status == ClaimStatus.APPROVED, "Claim is not approved");
        require(msg.value >= claim.insuranceShare, "Insufficient funds sent by Insurance");

        claim.status = ClaimStatus.PAID;
        
        // Forward funds to hospital
        _hospital.transfer(msg.value);

        emit ClaimPaid(_claimId, claim.insuranceShare, claim.patientShare, msg.value);
    }
}
