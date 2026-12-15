import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatEther, zeroAddress } from 'viem';
import { Search } from 'lucide-react';
import { link, Packet, Risk, Share, Tx } from './App';
import { short, message } from './config';
const states = ['待领取', '已抢完', '已过期', '已退款'];
function Pager({ page, set, total }) {
    return total > 10n ? _jsxs("div", { className: "row", children: [_jsx("button", { disabled: !page, onClick: () => set(page - 1), children: "\u4E0A\u4E00\u9875" }), page + 1, _jsx("button", { disabled: BigInt(page + 1) * 10n >= total, onClick: () => set(page + 1), children: "\u4E0B\u4E00\u9875" })] }) : null;
}
function Lookup({ s }) {
    const [value, set] = useState('');
    const match = value.trim().match(/^(?:.*#grab\/)?([1-9]\d{0,77})(?:\/(31337|11155111))?$/);
    const id = match ? BigInt(match[1]) : 0n;
    return _jsxs("form", { className: "search", onSubmit: e => { e.preventDefault(); if (id && id < 2n ** 256n)
            location.hash = link(id, match?.[2] ? Number(match[2]) : s.chain); }, children: [_jsx(Search, { size: 19 }), _jsx("input", { "aria-label": "\u7EA2\u5305 ID", placeholder: "\u8F93\u5165\u7EA2\u5305 ID \u6216\u9886\u53D6\u94FE\u63A5", value: value, onChange: e => set(e.target.value) }), _jsx("button", { disabled: !id || id >= 2n ** 256n, children: "\u67E5\u770B\u7EA2\u5305" })] });
}
function Countdown({ end }) {
    const [now, set] = useState(Date.now());
    useEffect(() => { const timer = setInterval(() => set(Date.now()), 1000); return () => clearInterval(timer); }, []);
    const t = Number(end) - Math.floor(now / 1000);
    return _jsx(_Fragment, { children: t > 0 ? [Math.floor(t / 3600), Math.floor(t % 3600 / 60), t % 60].map(x => String(x).padStart(2, '0')).join(':') : '已到期，等待区块更新' });
}
export function Detail({ raw, s }) {
    const id = raw && /^[1-9]\d{0,77}$/.test(raw) && BigInt(raw) < 2n ** 256n ? BigInt(raw) : 0n;
    const [page, set] = useState(0);
    const q = useQuery({ queryKey: [...s.key, 'detail', raw, page], enabled: !!id && !s.warning, refetchInterval: 4000, queryFn: async () => {
            const [[e, status], mine, records] = await Promise.all([s.detail(id), s.account ? s.claim(id) : null, s.client.readContract({ ...s.contract, functionName: 'claims', args: [id, BigInt(page) * 10n] })]);
            return { e, status, mine, records };
        } });
    if (!q.data)
        return _jsxs("section", { className: "panel narrow", children: [_jsx("h1", { children: "\u62A2\u7EA2\u5305" }), _jsx(Lookup, { s: s }), _jsx("p", { children: !id ? raw ? '无效的红包 ID' : '输入好友发来的红包编号或链接，查看领取详情。' : q.error ? message(q.error) : s.warning || '读取链上记录…' })] });
    const { e, status, mine, records } = q.data;
    const taken = e.count - e.left;
    const refund = status === 2 && s.account?.toLowerCase() === e.sender.toLowerCase();
    const action = { functionName: 'grab', args: [id] };
    return _jsxs(_Fragment, { children: [_jsx(Lookup, { s: s }), _jsxs("div", { className: "layout", children: [_jsx("aside", { children: _jsxs(Packet, { label: short(e.sender) + ' 的红包', celebrate: !!s.feedback?.success && !!mine?.amount, children: [_jsx("button", { className: "coin", "aria-label": "\u5F00\u7EA2\u5305", disabled: !!status || !!mine?.amount || s.busy || !!s.warning, onClick: () => s.submit(action), children: mine?.amount ? '领' : status ? '封' : '开' }), _jsxs("div", { className: "preview", children: [_jsx("b", { children: mine?.amount ? formatEther(mine.amount) + ' ETH' : states[status] }), _jsx("span", { children: mine?.amount ? '已领取' : status ? states[status] : s.busy ? '确认中…' : s.gate || '点击「开」领取' })] })] }) }), _jsxs("section", { className: "panel", children: [_jsxs("div", { className: "row", children: [_jsxs("h2", { children: ["\u7EA2\u5305 #", String(id)] }), _jsx(Share, { id: id, chain: s.chain })] }), _jsxs("p", { className: "break-all", children: ["\u6765\u81EA ", e.sender] }), _jsxs("div", { className: "row", children: [e.equalSplit ? '等额红包' : '拼手气红包', _jsx("strong", { children: states[status] })] }), _jsxs("div", { className: "row", children: ["\u603B\u91D1\u989D", _jsxs("b", { children: [formatEther(e.amount), " ETH"] })] }), _jsxs("div", { className: "row", children: ["\u5269\u4F59\u91D1\u989D", _jsxs("b", { children: [formatEther(e.remaining), " ETH"] })] }), !status && _jsxs("div", { className: "row", children: ["\u5269\u4F59\u65F6\u95F4", _jsx(Countdown, { end: e.deadline })] }), status === 3 && _jsxs("p", { children: ["\u5DF2\u9000\u56DE ", formatEther(e.refunded), " ETH"] }), refund && _jsx(Refund, { s: s, id: id }), !e.equalSplit && _jsx(Risk, {}), _jsxs("div", { className: "row", children: [_jsx("h3", { children: "\u9886\u53D6\u8BB0\u5F55" }), String(taken), " / ", String(e.count), " \u4EFD"] }), _jsx("progress", { max: "100", value: Number(taken * 100n / e.count) }), records.map(r => _jsxs("div", { className: "row", children: [_jsxs("div", { title: r.account, children: [short(r.account), _jsx("small", { className: "block", children: new Date(Number(r.time) * 1000).toLocaleString() })] }), _jsxs("b", { children: [formatEther(r.amount), " ETH"] })] }, r.account)), !taken && _jsx("p", { children: "\u8FD8\u6CA1\u6709\u4EBA\u9886\u53D6" }), _jsx(Pager, { page: page, set: set, total: taken })] })] })] });
}
function Refund({ s, id }) {
    return _jsx("button", { className: "line", disabled: s.busy || !!s.warning, onClick: () => s.submit({ functionName: 'refundExpired', args: [id, s.account || zeroAddress] }), children: s.gate || '退回剩余金额至当前钱包' });
}
export function Mine({ s }) {
    const [sent, toggle] = useState(true);
    const [page, set] = useState(0);
    const q = useQuery({ queryKey: [...s.key, 'history', sent, page], enabled: !!s.account && !s.warning, refetchInterval: 10000, queryFn: async () => {
            const [ids, total] = await s.client.readContract({ ...s.contract, functionName: 'history', args: [s.account, sent, BigInt(page) * 10n] });
            const items = await Promise.all(ids.map(async (id) => {
                const [e, status] = await s.detail(id);
                const record = sent ? null : await s.claim(id);
                return { id, e, status, value: record?.amount ?? e.amount, block: record?.height ?? e.createdBlock };
            }));
            return { items, total };
        } });
    return _jsxs("section", { className: "panel narrow", children: [_jsx("h1", { children: "\u6211\u7684\u7EA2\u5305" }), _jsx("div", { className: "choices", children: [true, false].map(v => _jsx("button", { className: sent === v ? 'selected' : '', onClick: () => { set(0); toggle(v); }, children: v ? '我发出的' : '我领取的' }, String(v))) }), !s.account ? _jsx("button", { className: "primary", onClick: s.open, children: "\u8FDE\u63A5\u94B1\u5305" }) : s.warning || q.error && message(q.error) || !q.data && '正在读取…' || !q.data?.items.length && '暂无记录', q.data?.items.map(({ id, e, status, value, block }) => _jsxs("article", { children: [_jsxs("div", { className: "row", children: [_jsxs("a", { href: link(id, s.chain), children: ["#", String(id), " \u00B7 ", e.equalSplit ? '等额' : '拼手气', "\u7EA2\u5305 \u2192"] }), _jsxs("b", { children: [formatEther(value), " ETH"] })] }), _jsxs("div", { className: "row", children: [states[status], _jsx(HistoryTx, { s: s, id: id, sent: sent, block: block })] }), sent && status === 2 && _jsx(Refund, { s: s, id: id })] }, String(id))), _jsx(Pager, { page: page, set: set, total: q.data?.total ?? 0n })] });
}
function HistoryTx({ s, id, sent, block }) {
    const q = useQuery({ queryKey: [...s.key, 'hash', sent, String(id), String(block)], staleTime: Infinity, queryFn: async () => {
            const logs = await s.client.getContractEvents({ ...s.contract, eventName: sent ? 'Created' : 'Grabbed', args: sent ? { id } : { id, account: s.account }, fromBlock: block, toBlock: block });
            return logs[0]?.transactionHash ?? null;
        } });
    return q.data ? _jsx(Tx, { hash: q.data, chain: s.chain }) : _jsxs("small", { children: ["\u533A\u5757 #", String(block)] });
}
