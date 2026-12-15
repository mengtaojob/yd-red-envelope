import { network, artifacts } from "hardhat";
import { writeFileSync, existsSync } from "node:fs";
import { formatEther, keccak256, type Hex } from "viem";
const { viem, networkName, provider } = await network.create();
const client = await viem.getPublicClient();
const chain = await client.getChainId();
if (!(
  (networkName === "localhost" && chain === 31337) ||
  (networkName === "sepolia" && chain === 11155111)
))
  throw Error("网络不匹配");
const file = "../frontend/src/config/" + chain + ".json";
if (chain === 11155111 && existsSync(file))
  throw Error("已存在 Sepolia 部署记录，请先核对");
const [wallet] = await viem.getWalletClients();
const account = wallet.account.address;
const balance = await client.getBalance({ address: account });
const { bytecode } = await artifacts.readArtifact("YdRedEnvelope");
const gas = await client.estimateGas({ account, data: bytecode as Hex });
const fee = await client.estimateFeesPerGas();
console.log(
  "链 ID",
  chain,
  "部署地址",
  account,
  "余额 ETH",
  formatEther(balance),
  "预估 gas",
  gas,
);
if (balance < gas * fee.maxFeePerGas) throw Error("部署余额不足");
const { contract, deploymentTransaction } =
  await viem.sendDeploymentTransaction("YdRedEnvelope");
const hash = deploymentTransaction.hash;
console.log("部署交易", hash);
const receipt = await client.waitForTransactionReceipt({
  hash,
  confirmations: chain === 31337 ? 1 : 2,
});
const address = contract.address;
const code = await client.getCode({ address });
if (
  receipt.status !== "success" ||
  !code ||
  receipt.contractAddress?.toLowerCase() !== address.toLowerCase()
)
  throw Error("部署检查失败");
const result = {
  address,
  hash,
  block: String(receipt.blockNumber),
  codeHash: keccak256(code),
};
writeFileSync(file, JSON.stringify(result, null, 2) + "\n");
console.log(result);

// 无交易时也定期出块，让本地过期退款可用。
if (chain === 31337)
  await provider.request({ method: "evm_setIntervalMining", params: [4000] });
