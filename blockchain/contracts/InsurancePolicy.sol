// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract InsurancePolicy {
    address public owner;

    enum PlanType { NONE, BASIC, PREMIUM, VIP }

    struct Policy {
        uint256 policyId;
        PlanType planType;
        uint256 coveragePercent; // 70, 80, 90
        uint256 maxCoverage; // in Wei
        uint256 startTime;
        bool isActive;
    }

    mapping(address => Policy) public policies;
    uint256 public nextPolicyId = 1;

    event PolicyPurchased(address indexed patient, uint256 policyId, PlanType planType, uint256 coveragePercent, uint256 maxCoverage);
    event PolicyDeactivated(address indexed patient, uint256 policyId);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can perform this action");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function purchasePolicy(address _patient, uint8 _planType, uint256 _coveragePercent, uint256 _maxCoverage) external payable {
        require(_planType > 0 && _planType <= 3, "Invalid plan type");
        
        policies[_patient] = Policy({
            policyId: nextPolicyId,
            planType: PlanType(_planType),
            coveragePercent: _coveragePercent,
            maxCoverage: _maxCoverage,
            startTime: block.timestamp,
            isActive: true
        });

        emit PolicyPurchased(_patient, nextPolicyId, PlanType(_planType), _coveragePercent, _maxCoverage);
        nextPolicyId++;
    }

    function getPolicy(address _patient) external view returns (
        uint256 policyId,
        uint8 planType,
        uint256 coveragePercent,
        uint256 maxCoverage,
        bool isActive
    ) {
        Policy memory p = policies[_patient];
        return (p.policyId, uint8(p.planType), p.coveragePercent, p.maxCoverage, p.isActive);
    }

    function deactivatePolicy(address _patient) external {
        require(msg.sender == owner || msg.sender == _patient, "Not authorized");
        policies[_patient].isActive = false;
        emit PolicyDeactivated(_patient, policies[_patient].policyId);
    }
}
