import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatEther, zeroAddress } from "viem";
import { Search } from "lucide-react";
import { link, Packet, Risk, Share, Tx } from "./App";
import { short, message } from "./config";
import { type AppState } from "./useEnvelope";
const states = ["待领取", "已抢完", "已过期", "已退款"];
function Pager({
  page,
  set,
  total,
}: {
  page: number;
  set: (p: number) => void;
  total: bigint;
}) {
  return total > 10n ? (
    <div className="row">
      <button disabled={!page} onClick={() => set(page - 1)}>
        上一页
      </button>
      {page + 1}
      <button
        disabled={BigInt(page + 1) * 10n >= total}
        onClick={() => set(page + 1)}
      >
        下一页
      </button>
    </div>
  ) : null;
}
function Lookup({ s }: { s: AppState }) {
  const [value, set] = useState("");
  const match = value
    .trim()
    .match(/^(?:.*#grab\/)?([1-9]\d{0,77})(?:\/(31337|11155111))?$/);
  const id = match ? BigInt(match[1]) : 0n;
  return (
    <form
      className="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (id && id < 2n ** 256n)
          location.hash = link(
            id,
            match?.[2] ? (Number(match[2]) as 31337 | 11155111) : s.chain,
          );
      }}
    >
      <Search size={19} />
      <input
        aria-label="红包 ID"
        placeholder="输入红包 ID 或领取链接"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      <button disabled={!id || id >= 2n ** 256n}>查看红包</button>
    </form>
  );
}
function Countdown({ end }: { end: bigint }) {
  const [now, set] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const t = Number(end) - Math.floor(now / 1000);
  return (
    <>
      {t > 0
        ? [Math.floor(t / 3600), Math.floor((t % 3600) / 60), t % 60]
            .map((x) => String(x).padStart(2, "0"))
            .join(":")
        : "已到期，等待区块更新"}
    </>
  );
}
export function Detail({ raw, s }: { raw?: string; s: AppState }) {
  const id =
    raw && /^[1-9]\d{0,77}$/.test(raw) && BigInt(raw) < 2n ** 256n
      ? BigInt(raw)
      : 0n;
  const [page, set] = useState(0);
  const q = useQuery({
    queryKey: [...s.key, "detail", raw, page],
    enabled: !!id && !s.warning,
    refetchInterval: 4000,
    queryFn: async () => {
      const [[e, status], mine, records] = await Promise.all([
        s.detail(id),
        s.account ? s.claim(id) : null,
        s.client.readContract({
          ...s.contract,
          functionName: "claims",
          args: [id, BigInt(page) * 10n],
        }),
      ]);
      const block = await s.client.getBlock();
      return {
        e,
        status,
        mine,
        records,
        offset: BigInt(Math.floor(Date.now() / 1000)) - block.timestamp,
      };
    },
  });
  if (!q.data)
    return (
      <section className="panel narrow">
        <h1>抢红包</h1>
        <Lookup s={s} />
        <p>
          {!id
            ? raw
              ? "无效的红包 ID"
              : "输入好友发来的红包编号或链接，查看领取详情。"
            : q.error
              ? message(q.error)
              : s.warning || "读取链上记录…"}
        </p>
      </section>
    );
  const { e, status, mine, records } = q.data;
  const taken = e.count - e.left;
  const refund =
    status === 2 && s.account?.toLowerCase() === e.sender.toLowerCase();
  const action = { functionName: "grab", args: [id] } as const;
  return (
    <>
      <Lookup s={s} />
      <div className="layout">
        <aside>
          <Packet
            label={short(e.sender) + " 的红包"}
            celebrate={!!s.feedback?.success && !!mine?.amount}
          >
            <button
              className="coin"
              aria-label="开红包"
              disabled={!!status || !!mine?.amount || s.busy || !!s.warning}
              onClick={() => s.submit(action)}
            >
              {mine?.amount ? "领" : status ? "封" : "开"}
            </button>
            <div className="preview">
              <b>
                {mine?.amount
                  ? formatEther(mine.amount) + " ETH"
                  : states[status]}
              </b>
              <span>
                {mine?.amount
                  ? "已领取"
                  : status
                    ? states[status]
                    : s.busy
                      ? "确认中…"
                      : s.gate || "点击「开」领取"}
              </span>
            </div>
          </Packet>
        </aside>
        <section className="panel">
          <div className="row">
            <h2>红包 #{String(id)}</h2>
            <Share id={id} chain={s.chain} />
          </div>
          <p className="break-all">来自 {e.sender}</p>
          <div className="row">
            {e.equalSplit ? "等额红包" : "拼手气红包"}
            <strong>{states[status]}</strong>
          </div>
          <div className="row">
            总金额<b>{formatEther(e.amount)} ETH</b>
          </div>
          <div className="row">
            剩余金额<b>{formatEther(e.remaining)} ETH</b>
          </div>
          {!status && (
            <div className="row">
              剩余时间
              <Countdown end={e.deadline + q.data.offset} />
            </div>
          )}
          {status === 3 && <p>已退回 {formatEther(e.refunded)} ETH</p>}
          {refund && <Refund s={s} id={id} />}
          {!e.equalSplit && <Risk />}
          <div className="row">
            <h3>领取记录</h3>
            {String(taken)} / {String(e.count)} 份
          </div>
          <progress max="100" value={Number((taken * 100n) / e.count)} />
          {records.map((r) => (
            <div className="row" key={r.account}>
              <div title={r.account}>
                {short(r.account)}
                <small className="block">
                  {new Date(Number(r.time) * 1000).toLocaleString()}
                </small>
              </div>
              <b>{formatEther(r.amount)} ETH</b>
            </div>
          ))}
          {!taken && <p>还没有人领取</p>}
          <Pager page={page} set={set} total={taken} />
        </section>
      </div>
    </>
  );
}
function Refund({ s, id }: { s: AppState; id: bigint }) {
  return (
    <button
      className="line"
      disabled={s.busy || !!s.warning}
      onClick={() =>
        s.submit({
          functionName: "refundExpired",
          args: [id, s.account || zeroAddress],
        })
      }
    >
      {s.gate || "退回剩余金额至当前钱包"}
    </button>
  );
}
export function Mine({ s }: { s: AppState }) {
  const [sent, toggle] = useState(true);
  const [page, set] = useState(0);
  const q = useQuery({
    queryKey: [...s.key, "history", sent, page],
    enabled: !!s.account && !s.warning,
    refetchInterval: 10000,
    queryFn: async () => {
      const [ids, total] = await s.client.readContract({
        ...s.contract,
        functionName: "history",
        args: [s.account!, sent, BigInt(page) * 10n],
      });
      const items = await Promise.all(
        ids.map(async (id) => {
          const [e, status] = await s.detail(id);
          const record = sent ? null : await s.claim(id);
          return {
            id,
            e,
            status,
            value: record?.amount ?? e.amount,
            block: record?.height ?? e.createdBlock,
          };
        }),
      );
      return { items, total };
    },
  });
  return (
    <section className="panel narrow">
      <h1>我的红包</h1>
      <div className="choices">
        {[true, false].map((v) => (
          <button
            key={String(v)}
            className={sent === v ? "selected" : ""}
            onClick={() => {
              set(0);
              toggle(v);
            }}
          >
            {v ? "我发出的" : "我领取的"}
          </button>
        ))}
      </div>
      {!s.account ? (
        <button className="primary" onClick={s.open}>
          连接钱包
        </button>
      ) : (
        s.warning ||
        (q.error && message(q.error)) ||
        (!q.data && "正在读取…") ||
        (!q.data?.items.length && "暂无记录")
      )}
      {q.data?.items.map(({ id, e, status, value, block }) => (
        <article key={String(id)}>
          <div className="row">
            <a href={link(id, s.chain)}>
              #{String(id)} · {e.equalSplit ? "等额" : "拼手气"}红包 →
            </a>
            <b>{formatEther(value)} ETH</b>
          </div>
          <div className="row">
            {states[status]}
            <HistoryTx s={s} id={id} sent={sent} block={block} />
          </div>
          {sent && status === 2 && <Refund s={s} id={id} />}
        </article>
      ))}
      <Pager page={page} set={set} total={q.data?.total ?? 0n} />
    </section>
  );
}
function HistoryTx({
  s,
  id,
  sent,
  block,
}: {
  s: AppState;
  id: bigint;
  sent: boolean;
  block: bigint;
}) {
  const q = useQuery({
    queryKey: [...s.key, "hash", sent, String(id), String(block)],
    staleTime: Infinity,
    queryFn: async () => {
      const logs = await s.client.getContractEvents({
        ...s.contract,
        eventName: sent ? "Created" : "Grabbed",
        args: sent ? { id } : { id, account: s.account },
        fromBlock: block,
        toBlock: block,
      });
      return logs[0]?.transactionHash ?? null;
    },
  });
  return q.data ? (
    <Tx hash={q.data} chain={s.chain} />
  ) : (
    <small>区块 #{String(block)}</small>
  );
}
