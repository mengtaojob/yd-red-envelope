import "./style.css";
import {
  createPublicClient,
  createWalletClient,
  custom,
  formatEther,
  keccak256,
  type EIP1193Provider,
  type Hash,
  type Hex,
} from "viem";
import { sepolia } from "viem/chains";
import artifact from "../../contracts/artifacts/contracts/YdRedEnvelope.sol/YdRedEnvelope.json";
import { deployment } from "./config";

const report = document.querySelector("#report")!;
const status = document.querySelector("#status")!;
const button = document.querySelector<HTMLButtonElement>("#deploy")!;
const tx = document.querySelector<HTMLAnchorElement>("#tx")!;
const data = artifact.bytecode as Hex;
const key = "yd:11155111:deployment";
let started = false;
function error(e: unknown) {
  status.textContent =
    e instanceof Error ? e.message.slice(0, 240) : "检查未完成，请刷新重试";
}
async function start(provider: EIP1193Provider) {
  const transport = custom(provider, { retryCount: 0 });
  const client = createPublicClient({ chain: sepolia, transport });
  const wallet = createWalletClient({ chain: sepolia, transport });
  const [account] = await wallet.getAddresses();
  if (!account || (await wallet.getChainId()) !== sepolia.id)
    throw Error("请先连接 MetaMask 并切换到 Sepolia");
  report.textContent =
    "MetaMask · " + account + "\n创建字节码哈希 " + keccak256(data);
  async function track(hash: Hash) {
    tx.href = "https://sepolia.etherscan.io/tx/" + hash;
    tx.textContent = "在 Etherscan 查看交易";
    status.textContent = "等待两次确认…\n" + hash;
    const receipt = await client.waitForTransactionReceipt({
      hash,
      confirmations: 2,
      timeout: 240000,
    });
    const address = receipt.contractAddress;
    const transaction = await client.getTransaction({ hash });
    if (
      (await wallet.getChainId()) !== sepolia.id ||
      receipt.status !== "success" ||
      !address ||
      transaction.input !== data ||
      transaction.value !== 0n ||
      (await client.getCode({ address })) !== artifact.deployedBytecode
    )
      throw Error("部署回执或运行时代码不符，请检查交易");
    status.textContent =
      "部署已确认，运行时代码一致\n合约 " +
      address +
      "\n交易 " +
      hash +
      "\n区块 " +
      receipt.blockNumber +
      "\n实际手续费 " +
      formatEther(receipt.gasUsed * receipt.effectiveGasPrice) +
      " SepoliaETH";
  }
  const previous = deployment(11155111)?.hash || localStorage.getItem(key);
  if (previous) return track(previous as Hash);
  async function check() {
    if (
      (await wallet.getChainId()) !== 11155111 ||
      (await wallet.getAddresses())[0] !== account
    )
      throw Error("账户或网络已改变，请重新检查");
    const balance = await client.getBalance({ address: account });
    const gas = await client.estimateGas({ account, data, value: 0n });
    const price = await client.getGasPrice();
    report.textContent =
      "MetaMask · " +
      account +
      "\n余额 " +
      formatEther(balance) +
      " SepoliaETH\n预计 Gas " +
      gas +
      "\n请在钱包核对最高费用，钱包优先费可能远高于节点报价。\n创建字节码哈希 " +
      keccak256(data);
    if (balance < gas * price) throw Error("余额不足");
  }
  await check();
  button.disabled = false;
  button.onclick = async () => {
    button.disabled = true;
    try {
      await check();
      if (localStorage.getItem(key)) throw Error("存在前一笔部署，请刷新查看");
      status.textContent = "请本人在 MetaMask 核对网络、创建合约和手续费。";
      const hash = await wallet.sendTransaction({
        account,
        chain: sepolia,
        data,
        value: 0n,
      });
      localStorage.setItem(key, hash);
      await track(hash);
    } catch (e) {
      error(e);
    }
  };
}
if (import.meta.env.DEV && location.hostname === "127.0.0.1") {
  window.addEventListener("eip6963:announceProvider", (event) => {
    const { info, provider } = (event as CustomEvent).detail;
    if (started || info.rdns !== "io.metamask") return;
    started = true;
    start(provider).catch(error);
  });
  window.dispatchEvent(new Event("eip6963:requestProvider"));
}
