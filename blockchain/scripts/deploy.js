import hre from "hardhat";
import fs from "fs";
import path from "path";
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const [deployer, insuranceCompany, hospital, patient] = await hre.ethers.getSigners();

  console.log("Deploying contracts with the account:", deployer.address);

  // Deploy InsurancePolicy
  const InsurancePolicy = await hre.ethers.getContractFactory("InsurancePolicy");
  const policy = await InsurancePolicy.deploy();
  await policy.waitForDeployment();
  const policyAddress = await policy.getAddress();
  console.log("InsurancePolicy deployed to:", policyAddress);

  // Deploy ClaimManager
  const ClaimManager = await hre.ethers.getContractFactory("ClaimManager");
  const claimManager = await ClaimManager.deploy(policyAddress, insuranceCompany.address);
  await claimManager.waitForDeployment();
  const claimManagerAddress = await claimManager.getAddress();
  console.log("ClaimManager deployed to:", claimManagerAddress);

  // Save the deployment info
  const deploymentInfo = {
    network: hre.network.name,
    insurancePolicy: policyAddress,
    claimManager: claimManagerAddress,
    insuranceCompany: insuranceCompany.address,
    hospital: hospital.address,
    patient: patient.address
  };

  const outputDir = path.join(__dirname, "../build-info");
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir);
  }
  fs.writeFileSync(
    path.join(outputDir, "deployed-addresses.json"),
    JSON.stringify(deploymentInfo, null, 2)
  );
  console.log("Deployed addresses written to build-info/deployed-addresses.json");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
