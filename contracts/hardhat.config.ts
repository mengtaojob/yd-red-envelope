import { defineConfig, configVariable } from "hardhat/config";
import toolbox from "@nomicfoundation/hardhat-toolbox-viem";
import { createRequire } from "node:module";
const path = createRequire(import.meta.url).resolve("solc/soljson.js");
export default defineConfig({
  plugins: [toolbox],
  solidity: {
    version: "0.8.21",
    path,
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: "shanghai",
    },
  },
  networks: {
    localhost: { type: "http", url: "http://127.0.0.1:18545", chainId: 31337 },
    sepolia: {
      type: "http",
      url: configVariable("SEPOLIA_RPC_URL"),
      chainId: 11155111,
      accounts: [configVariable("SEPOLIA_PRIVATE_KEY")],
    },
  },
  verify: { etherscan: { apiKey: configVariable("ETHERSCAN_API_KEY") } },
});
