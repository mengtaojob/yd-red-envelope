import { useEffect, useState } from "react";
import {
  Wallet as WalletIcon,
  ChevronDown,
  Copy,
  ExternalLink,
  Gift,
  Shuffle,
  Equal,
  Clock3,
  Send,
  ShieldCheck,
} from "lucide-react";
import { parseEther, formatEther, type Hash } from "viem";
import { useConnection } from "wagmi";
import { type Chain, nameOf, short, deployment } from "./config";
import { Wallet } from "./Wallet";
import { useEnvelope, type AppState } from "./useEnvelope";
import { Detail, Mine } from "./Records";

const tabs = { send: "发红包", grab: "抢红包", mine: "我的红包" };
const route = () => location.hash.slice(1).split("/");
export const link = (id: bigint, chain: Chain) => "#grab/" + id + "/" + chain;
export function Tx({ hash, chain }: { hash: Hash; chain: Chain }) {
  return chain === 11155111 ? (
    <a
      href={"https://sepolia.etherscan.io/tx/" + hash}
      target="_blank"
      rel="noreferrer"
    >
      查看交易 <ExternalLink size={13} />
    </a>
  ) : (
    <small title={hash}>本地交易 {short(hash)}</small>
  );
}
export function Share({ id, chain }: { id: bigint; chain: Chain }) {
  const [label, set] = useState("复制领取链接");
  return (
    <button
      onClick={async () => {
        const url = new URL(link(id, chain), location.href).href;
        try {
          await navigator.clipboard.writeText(url);
          set("已复制");
        } catch {
          prompt("复制领取链接", url);
        }
      }}
    >
      <Copy size={14} /> {label}
    </button>
  );
}
export default function App() {
  const [[tab, raw], navigate] = useState(route);
  const [chain, choose] = useState<Chain>(
    route()[2] === "11155111" ||
      (!route()[2] && (!!deployment(11155111) || !deployment(31337)))
      ? 11155111
      : 31337,
  );
  const [modal, show] = useState(false);
  const { address, chainId } = useConnection();
  useEffect(() => {
    function change() {
      navigate(route());
      if (route()[2]) choose(route()[2] === "11155111" ? 11155111 : 31337);
    }
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  const page = Object.hasOwn(tabs, tab) ? tab : "send";
  return (
    <>
      <header>
        <div className="bar">
          <a href="#send" className="brand">
            <i>灯</i>一灯红包
          </a>
          <nav>
            {Object.entries(tabs).map(([k, v]) => (
              <a key={k} href={"#" + k} className={page === k ? "active" : ""}>
                {v}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <button className="network" onClick={() => show(true)}>
              <span /> {nameOf(chain)} <ChevronDown size={14} />
            </button>
            <button className="wallet" onClick={() => show(true)}>
              <WalletIcon size={17} />
              {address ? short(address) : "连接钱包"}
            </button>
          </div>
        </div>
      </header>
      <main>
        <Content
          key={
            page === "send"
              ? page + chain
              : [page, raw, chain, address, chainId].join()
          }
          page={page}
          raw={raw}
          chain={chain}
          open={() => show(true)}
        />
        <footer>
          <ShieldCheck size={16} /> 仅供测试网学习 · 请勿使用真实资产
        </footer>
      </main>
      {modal && (
        <Wallet
          chain={chain}
          choose={(id) => {
            choose(id);
            if (raw && id !== chain) location.hash = "#grab";
          }}
          close={() => show(false)}
        />
      )}
    </>
  );
}
function Content({
  page,
  raw,
  chain,
  open,
}: {
  page: string;
  raw?: string;
  chain: Chain;
  open: () => void;
}) {
  const s = useEnvelope(chain, open);
  const f = s.feedback;
  return (
    <>
      {s.warning && <div className="notice">{s.warning}</div>}
      {s.gate === "切换网络" && (
        <button className="notice" onClick={open}>
          钱包网络不匹配，点击切换至 {nameOf(chain)}
        </button>
      )}
      {f && (
        <div role="status" className={"notice " + (f.success ? "success" : "")}>
          {f.text} {f.hash && <Tx hash={f.hash} chain={chain} />}{" "}
          {f.id && page === "send" && (
            <>
              <Share id={f.id} chain={chain} />
              <a href={link(f.id, chain)}>查看红包 →</a>
            </>
          )}
        </div>
      )}
      {page === "send" ? (
        <Create s={s} />
      ) : page === "mine" ? (
        <Mine s={s} />
      ) : (
        <Detail raw={raw} s={s} />
      )}
    </>
  );
}
export function Packet({
  children,
  label = "恭喜发财，大吉大利",
  celebrate = false,
}: {
  children: React.ReactNode;
  label?: string;
  celebrate?: boolean;
}) {
  return (
    <div className={"packet " + (celebrate ? "celebrate" : "")}>
      <div className="flap" />
      <div className="wish">{label}</div>
      {children}
      <div className="seal">一灯红包</div>
    </div>
  );
}
export function Risk() {
  return (
    <p className="risk">
      拼手气使用可预测、可操纵的链上伪随机数，仅供测试网演示。
    </p>
  );
}
function Create({ s }: { s: AppState }) {
  const [money, amount] = useState("");
  const [num, count] = useState("");
  const [equal, split] = useState(false);
  const [duration, set] = useState("86400");
  const value = /^\d{1,60}(\.\d{1,18})?$/.test(money) ? parseEther(money) : 0n;
  const n = /^[1-9]\d{0,59}$/.test(num) ? BigInt(num) : 0n;
  const error = !value
    ? "请输入正数金额，最多 18 位小数"
    : !n
      ? "请输入正整数份数"
      : value < n
        ? "每份至少需要 1 wei"
        : "";
  return (
    <div className="layout">
      <section className="panel form">
        <div className="flex items-center gap-3">
          <span className="icon">
            <Gift size={22} />
          </span>
          <h1>发红包</h1>
        </div>
        <div className="choices">
          {[false, true].map((v) => (
            <button
              key={String(v)}
              className={equal === v ? "selected" : ""}
              onClick={() => split(v)}
            >
              {v ? <Equal size={18} /> : <Shuffle size={17} />}
              {v ? "等额红包" : "拼手气红包"}
            </button>
          ))}
        </div>
        <label>
          红包总金额
          <div className="field">
            <input
              inputMode="decimal"
              placeholder="0.00"
              value={money}
              onChange={(e) => amount(e.target.value)}
            />
            ETH
          </div>
        </label>
        <label>
          红包份数
          <div className="field">
            <input
              inputMode="numeric"
              placeholder="请输入份数"
              value={num}
              onChange={(e) => count(e.target.value)}
            />
            个
          </div>
        </label>
        <label>
          有效时间
          <div className="field">
            <Clock3 size={18} />
            <select value={duration} onChange={(e) => set(e.target.value)}>
              {Object.entries({
                60: "1 分钟",
                3600: "1 小时",
                86400: "24 小时",
                259200: "3 天",
                604800: "7 天",
              }).map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </label>
        {(money && !value) || (num && !n) || (money && num && error) ? (
          <strong>{error}</strong>
        ) : equal ? (
          <p className="risk">
            每份 {n ? formatEther(value / n) : "—"} ETH，尾份包含余数。
          </p>
        ) : (
          <Risk />
        )}
        <button
          className="primary"
          disabled={s.busy || (!s.gate && !!(s.warning || error))}
          onClick={() =>
            s.gate
              ? s.open()
              : s.submit({
                  functionName: "createRedEnvelope",
                  args: [n, equal, BigInt(duration)],
                  value,
                })
          }
        >
          <Send size={18} />
          {s.busy
            ? "交易处理中…"
            : s.gate
              ? s.gate + (s.account ? "" : "发红包")
              : "发红包"}
        </button>
      </section>
      <aside>
        <Packet>
          <div className="coin">开</div>
          <div className="preview">
            <b>
              {value ? formatEther(value) : "0.00"} <small>ETH</small>
            </b>
            <span>
              {equal ? "等额" : "拼手气"}红包 · {String(n)} 份
            </span>
          </div>
        </Packet>
        <div className="caption">红包预览</div>
      </aside>
    </div>
  );
}
