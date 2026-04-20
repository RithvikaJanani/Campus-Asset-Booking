/**
 * deploy.js — Hardhat deployment script for CampusBooking
 *
 * Usage:
 *   npx hardhat run scripts/deploy.js --network localhost
 *
 * Make sure `npx hardhat node` is running in a separate terminal first.
 */

const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("─────────────────────────────────────────");
  console.log("  Deploying CampusBooking Contract");
  console.log("─────────────────────────────────────────");

  // Get the deployer account (first account from Hardhat node)
  const [deployer, user1, user2] = await ethers.getSigners();
  console.log(`\n📌 Deployer (Admin): ${deployer.address}`);

  const deployerBalance = await ethers.provider.getBalance(deployer.address);
  console.log(`   Balance: ${ethers.formatEther(deployerBalance)} ETH\n`);

  // ── Deploy ─────────────────────────────────────────────────────────────────
  const CampusBooking = await ethers.getContractFactory("CampusBooking");
  const campusBooking = await CampusBooking.deploy();
  await campusBooking.waitForDeployment();

  const contractAddress = await campusBooking.getAddress();
  console.log(`✅ CampusBooking deployed at: ${contractAddress}`);

  // ── Seed: Register sample users ───────────────────────────────────────────
  console.log("\n📋 Registering sample users...");
  await campusBooking.registerUser(user1.address);
  console.log(`   ✔ Registered user1: ${user1.address}`);

  await campusBooking.registerUser(user2.address);
  console.log(`   ✔ Registered user2: ${user2.address}`);

  // ── Seed: Add sample assets ────────────────────────────────────────────────
  console.log("\n🏛️  Adding sample assets...");
  const oneFinney = ethers.parseEther("0.001"); // 0.001 ETH per hour

  await campusBooking.addAsset(
    "Physics Lab A",
    "Fully equipped physics laboratory with 20 workstations",
    oneFinney
  );
  console.log("   ✔ Asset 1: Physics Lab A  (0.001 ETH/hr)");

  await campusBooking.addAsset(
    "Conference Hall B",
    "100-seat air-conditioned conference hall with AV setup",
    ethers.parseEther("0.002")
  );
  console.log("   ✔ Asset 2: Conference Hall B  (0.002 ETH/hr)");

  await campusBooking.addAsset(
    "3D Printer Station",
    "Industrial-grade 3D printer with filament included",
    ethers.parseEther("0.0005")
  );
  console.log("   ✔ Asset 3: 3D Printer Station  (0.0005 ETH/hr)");

  // ── Save deployment info to frontend ──────────────────────────────────────
  const deploymentInfo = {
    contractAddress,
    network: "localhost",
    chainId: 31337,
    deployedAt: new Date().toISOString(),
    deployer: deployer.address,
    // NOTE: ABI is read separately from artifacts
  };

  // Write to a JSON file that the frontend can import
  const outputDir = path.join(__dirname, "../frontend/src/utils");
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  fs.writeFileSync(
    path.join(outputDir, "deployment.json"),
    JSON.stringify(deploymentInfo, null, 2)
  );
  console.log("\n💾 Deployment info saved to frontend/src/utils/deployment.json");

  // Also copy the ABI from artifacts
  const artifactPath = path.join(
    __dirname,
    "../artifacts/contracts/CampusBooking.sol/CampusBooking.json"
  );
  const abiOutputPath = path.join(outputDir, "CampusBookingABI.json");

  if (fs.existsSync(artifactPath)) {
    const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
    fs.writeFileSync(
      abiOutputPath,
      JSON.stringify({ abi: artifact.abi }, null, 2)
    );
    console.log("💾 ABI saved to frontend/src/utils/CampusBookingABI.json");
  }

  console.log("\n─────────────────────────────────────────");
  console.log("  Deployment complete! 🎉");
  console.log("─────────────────────────────────────────\n");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
