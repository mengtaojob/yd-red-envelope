import { createConfig, http } from "wagmi";
import { sepolia, hardhat } from "wagmi/chains";
import { injected } from "wagmi/connectors";
import { getConnection } from "wagmi/actions";
import {
  custom,
  fallback,
  type EIP1193Provider,
  type Address,
  type Hash,
} from "viem";
const url = "http://127.0.0.1:18545";
const local = { ...hardhat, rpcUrls: { default: { http: [url] } } };
// 只借用已授权且当前连接到 Sepolia 的钱包进行公开读取。
const walletRead = custom(
  {
    async request(req: {
      method: string;
      params?: unknown[];
    }): Promise<unknown> {
      if (
        !/^eth_(chainId|blockNumber|get[A-Z]|call$|estimateGas$|gasPrice$|feeHistory$|maxPriorityFeePerGas$)/.test(
          req.method,
        )
      )
        throw Error("仅限链上查询");
      const { connector, chainId } = getConnection(config);
      if (!connector || chainId !== 11155111) throw Error("未连接 Sepolia");
      const provider = (await connector.getProvider()) as EIP1193Provider;
      if ((await provider.request({ method: "eth_chainId" })) !== "0xaa36a7")
        throw Error("网络已更改");
      return (
        provider as { request: (request: typeof req) => Promise<unknown> }
      ).request(req);
    },
  },
  { retryCount: 0 },
);
export const config = createConfig({
  chains: [local, sepolia],
  multiInjectedProviderDiscovery: true,
  connectors: [injected({ target: "metaMask" })],
  transports: {
    31337: http(url),
    11155111: fallback([
      walletRead,
      http(
        import.meta.env.VITE_SEPOLIA_RPC_URL ||
          "https://ethereum-sepolia-rpc.publicnode.com",
      ),
      http("https://ethereum-sepolia.publicnode.com"),
    ]),
  },
});
export type Chain = 31337 | 11155111;
const files = import.meta.glob<{
  address: Address;
  hash: Hash;
  codeHash: Hash;
}>("./*.json", { eager: true, import: "default" });
export const deployment = (chain: Chain) => files["./" + chain + ".json"];
export const nameOf = (chain?: number) =>
  chain === 31337
    ? "Hardhat 本地"
    : chain === 11155111
      ? "Sepolia"
      : "其他网络 " + chain;
export const short = (s: string) => s.slice(0, 6) + "…" + s.slice(-4);
export function message(e: unknown) {
  const reason = String(e);
  for (const [pattern, label] of [
    ["reject|denied|4001", "你已取消钱包请求"],
    ["insufficient funds|exceeds the balance", "ETH 余额不足，请预留 Gas 费"],
    ["AlreadyGrabbed", "该地址已经领过了"],
    ["SoldOut", "红包余额已领完或退回"],
    ["Expired", "红包已过期"],
    ["Missing", "红包不存在"],
    ["TooEarly", "尚未到期，请等待新区块"],
    ["InvalidDeadline", "请选择未来的截止时间"],
    ["InvalidCount|InsufficientAmount", "每份红包至少需要 1 wei"],
    ["Unauthorized", "只有发红包人可以退款"],
    ["TransferFailed", "收款方拒收，交易已回滚"],
    ["chain|network", "请核对钱包网络和 RPC 地址"],
    ["ProviderNotFound", "未发现钱包，请安装或解锁 MetaMask"],
  ])
    if (new RegExp(pattern, "i").test(reason)) return label;
  return "操作未完成，请检查网络、余额和钱包提示后重试";
}
