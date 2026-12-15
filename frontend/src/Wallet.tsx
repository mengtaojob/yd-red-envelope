import { useState } from "react";
import { useConnectors, useConnection, useBalance } from "wagmi";
import { connect, disconnect, switchChain } from "wagmi/actions";
import { formatEther } from "viem";
import { X, WalletCards } from "lucide-react";
import { config, message, nameOf, type Chain } from "./config";
export function Wallet({
  chain,
  choose,
  close,
}: {
  chain: Chain;
  choose: (id: Chain) => void;
  close: () => void;
}) {
  const { address, chainId, connector } = useConnection();
  const balance = useBalance({
    address,
    chainId: chain,
    query: { enabled: !!address && chainId === chain, refetchInterval: 5000 },
  });
  const [error, set] = useState("");
  const [busy, wait] = useState(false);
  const connectors = useConnectors();
  const list = connectors
    .filter(
      (c) =>
        c.id !== "metaMask" || !connectors.some((x) => x.id === "io.metamask"),
    )
    .sort(
      (a, b) =>
        Number(/metamask/i.test(b.name)) - Number(/metamask/i.test(a.name)),
    );
  async function run(fn: () => Promise<unknown>, keplr = false) {
    wait(true);
    set("");
    try {
      await fn();
      close();
    } catch (e) {
      set(
        keplr
          ? "Keplr 可能不支持该 EVM 网络，请断开并选择 MetaMask。"
          : message(e),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="veil" onClick={close}>
      <section
        role="dialog"
        aria-label="钱包管理"
        className="panel modal"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="float-right" onClick={close} aria-label="关闭">
          <X />
        </button>
        <h2>{address ? "我的钱包" : "连接钱包"}</h2>
        {address && (
          <>
            <p>
              {connector?.name} · {nameOf(chainId)}
            </p>
            <p className="break-all">{address}</p>
            <b>{balance.data && formatEther(balance.data.value) + " ETH"}</b>
          </>
        )}
        <p>应用网络</p>
        <div className="choices">
          {([31337, 11155111] as const).map((id) => (
            <button
              key={id}
              className={chain === id ? "selected" : ""}
              disabled={busy}
              onClick={() => {
                choose(id);
                if (address)
                  run(
                    () => switchChain(config, { chainId: id }),
                    /keplr/i.test(connector?.name || ""),
                  );
              }}
            >
              {nameOf(id)}
            </button>
          ))}
        </div>
        {address ? (
          <>
            <button
              className="line"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const provider = (await connector!.getProvider()) as {
                    request: (arg: object) => Promise<unknown>;
                  };
                  await provider.request({
                    method: "wallet_requestPermissions",
                    params: [{ eth_accounts: {} }],
                  });
                })
              }
            >
              切换账户
            </button>
            <button
              className="line"
              onClick={() => run(() => disconnect(config))}
            >
              断开钱包
            </button>
            <p>
              也可在钱包扩展内切换账户。如 Keplr 无法切换，请断开并选择
              MetaMask。
            </p>
          </>
        ) : (
          <>
            {list.map((c) => (
              <button
                key={c.uid}
                disabled={busy}
                className="line"
                onClick={() =>
                  run(
                    () => connect(config, { connector: c, chainId: chain }),
                    /keplr/i.test(c.name),
                  )
                }
              >
                <WalletCards size={18} />
                {c.name}
              </button>
            ))}
            <p>优先使用 MetaMask。Keplr 需启用 EVM 并支持目标网络。</p>
          </>
        )}
        {busy && <p>请在钱包中确认…</p>}
        <strong>{error}</strong>
      </section>
    </div>
  );
}
