require("@nomicfoundation/hardhat-toolbox");

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.19",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  networks: {
    // Local Hardhat network (default — spun up automatically by `npx hardhat node`)
    hardhat: {
      chainId: 31337,
    },
    // Named localhost network so scripts can target it explicitly
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337,
    },
    // ── Testnets (fill in your own RPC URL + private key via .env) ──────────
    // sepolia: {
    //   url: process.env.SEPOLIA_URL || "",
    //   accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
    // },
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
};
