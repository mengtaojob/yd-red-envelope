import { useState } from "react";
import { useConnection } from "wagmi";
import { getPublicClient, writeContract } from "wagmi/actions";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  formatEther,
  keccak256,
  parseEventLogs,
  type Hash,
  type Address,
} from "viem";
import { config, deployment, message, type Chain } from "./config";
import { abi } from "./abi/envelope";
type Action =
  | {
      functionName: "createRedEnvelope";
      args: readonly [bigint, boolean, bigint];
      value: bigint;
    }
  | { functionName: "grab"; args: readonly [bigint] }
  | { functionName: "refundExpired"; args: readonly [bigint, Address] };
type Feedback = { text: string; hash?: Hash; id?: bigint; success?: boolean };
export function useEnvelope(chain: Chain, open: () => void) {
  const { address: account, chainId } = useConnection();
  const client = getPublicClient(config, { chainId: chain });
  const deploy = deployment(chain);
  const contract = { address: deploy?.address, abi };
  const key = [chain, contract.address, account];
  const cache = useQueryClient();
  const [feedback, set] = useState<Feedback>();
  const [busy, wait] = useState(false);
  const check = useQuery({
    queryKey: [...key, "code"],
    enabled: !!deploy,
    refetchInterval: 15000,
    queryFn: async () => {
      if ((await client.getChainId()) !== chain) return false;
      const code = await client.getCode({ address: contract.address });
      return !!code && keccak256(code) === deploy.codeHash;
    },
  });
  const warning = !deploy
    ? "该网络尚未部署合约"
    : check.isError
      ? "无法连接节点，请检查 RPC"
      : check.data === false
        ? "合约与部署记录不匹配，请检查网络"
        : check.isPending
          ? "正在核对合约…"
          : "";
  const gate = !account ? "连接钱包" : chainId !== chain ? "切换网络" : "";
  async function submit(action: Action) {
    if (!account || gate) return open();
    if (warning || busy) return;
    wait(true);
    set({ text: "请在钱包中确认交易…" });
    let hash: Hash | undefined;
    let confirmed = false;
    try {
      // 表单传入有效秒数。以最新区块为基准，兼容本地链快进。
      if (action.functionName === "createRedEnvelope") {
        const [count, equal, duration] = action.args;
        const { timestamp } = await client.getBlock();
        action = { ...action, args: [count, equal, timestamp + duration] };
      }
      const params = { ...contract, ...action, account, chainId: chain };
      switch (params.functionName) {
        case "createRedEnvelope":
          await client.simulateContract(params);
          hash = await writeContract(config, params);
          break;
        case "grab":
          await client.simulateContract(params);
          hash = await writeContract(config, params);
          break;
        case "refundExpired":
          await client.simulateContract(params);
          hash = await writeContract(config, params);
          break;
      }
      set({ text: "等待区块确认…", hash });
      const receipt = await client.waitForTransactionReceipt({
        hash,
        onReplaced: (r) => {
          hash = r.transaction.hash;
        },
      });
      if (receipt.status !== "success") {
        set({ text: "交易执行失败，状态已回滚", hash });
        return;
      }
      confirmed = true;
      const event = parseEventLogs({
        abi,
        logs: receipt.logs.filter(
          (l) => l.address.toLowerCase() === contract.address.toLowerCase(),
        ),
      }).find(
        (l) =>
          l.eventName ===
          (
            {
              createRedEnvelope: "Created",
              grab: "Grabbed",
              refundExpired: "Refunded",
            } as const
          )[action.functionName],
      );
      if (!event) {
        set({ text: "未找到对应事件，请核对交易是否被替换", hash });
        return;
      }
      const { id, amount } = event.args;
      set({
        id,
        hash,
        success: true,
        text:
          event.eventName === "Created"
            ? "发送成功 · 红包 #" + id
            : (event.eventName === "Grabbed" ? "抢到了 " : "已退回 ") +
              formatEther(amount) +
              " ETH",
      });
    } catch (e) {
      set({
        hash,
        text: confirmed
          ? "交易已确认，请核对链上记录"
          : hash
            ? "确认超时，请核对交易后再操作"
            : message(e),
      });
    } finally {
      wait(false);
      void cache.invalidateQueries();
    }
  }
  const detail = (id: bigint) =>
    client.readContract({ ...contract, functionName: "detail", args: [id] });
  const claim = (id: bigint) =>
    client.readContract({
      ...contract,
      functionName: "claimOf",
      args: [id, account!],
    });
  return {
    chain,
    client,
    account,
    contract,
    key,
    feedback,
    busy,
    warning,
    gate,
    submit,
    detail,
    claim,
    open,
  };
}
export type AppState = ReturnType<typeof useEnvelope>;
