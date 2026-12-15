import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { Wallet as WalletIcon, ChevronDown, Copy, ExternalLink, Gift, Shuffle, Equal, Clock3, Send, ShieldCheck } from 'lucide-react';
import { parseEther, formatEther } from 'viem';
import { useConnection } from 'wagmi';
import { nameOf, short, deployment } from './config';
import { Wallet } from './Wallet';
import { useEnvelope } from './useEnvelope';
import { Detail, Mine } from './Records';
const tabs = { send: '发红包', grab: '抢红包', mine: '我的红包' };
const route = () => location.hash.slice(1).split('/');
export const link = (id, chain) => '#grab/' + id + '/' + chain;
export function Tx({ hash, chain }) {
    return chain === 11155111 ? _jsxs("a", { href: 'https://sepolia.etherscan.io/tx/' + hash, target: "_blank", rel: "noreferrer", children: ["\u67E5\u770B\u4EA4\u6613 ", _jsx(ExternalLink, { size: 13 })] }) : _jsxs("small", { title: hash, children: ["\u672C\u5730\u4EA4\u6613 ", short(hash)] });
}
export function Share({ id, chain }) {
    const [label, set] = useState('复制领取链接');
    return _jsxs("button", { onClick: async () => { const url = new URL(link(id, chain), location.href).href; try {
            await navigator.clipboard.writeText(url);
            set('已复制');
        }
        catch {
            prompt('复制领取链接', url);
        } }, children: [_jsx(Copy, { size: 14 }), " ", label] });
}
export default function App() {
    const [[tab, raw], navigate] = useState(route);
    const [chain, choose] = useState(route()[2] === '11155111' || (!route()[2] && !deployment(31337)) ? 11155111 : 31337);
    const [modal, show] = useState(false);
    const { address, chainId } = useConnection();
    useEffect(() => { function change() { navigate(route()); if (route()[2])
        choose(route()[2] === '11155111' ? 11155111 : 31337); } window.addEventListener('hashchange', change); return () => window.removeEventListener('hashchange', change); }, []);
    const page = Object.hasOwn(tabs, tab) ? tab : 'send';
    return _jsxs(_Fragment, { children: [_jsx("header", { children: _jsxs("div", { className: "bar", children: [_jsxs("a", { href: "#send", className: "brand", children: [_jsx("i", { children: "\u706F" }), "\u4E00\u706F\u7EA2\u5305"] }), _jsx("nav", { children: Object.entries(tabs).map(([k, v]) => _jsx("a", { href: '#' + k, className: page === k ? 'active' : '', children: v }, k)) }), _jsxs("div", { className: "flex items-center gap-3", children: [_jsxs("button", { className: "network", onClick: () => show(true), children: [_jsx("span", {}), " ", nameOf(chain), " ", _jsx(ChevronDown, { size: 14 })] }), _jsxs("button", { className: "wallet", onClick: () => show(true), children: [_jsx(WalletIcon, { size: 17 }), address ? short(address) : '连接钱包'] })] })] }) }), _jsxs("main", { children: [_jsx(Content, { page: page, raw: raw, chain: chain, open: () => show(true) }, [page, raw, chain, address, chainId].join()), _jsxs("footer", { children: [_jsx(ShieldCheck, { size: 16 }), " \u4EC5\u4F9B\u6D4B\u8BD5\u7F51\u5B66\u4E60 \u00B7 \u8BF7\u52FF\u4F7F\u7528\u771F\u5B9E\u8D44\u4EA7"] })] }), modal && _jsx(Wallet, { chain: chain, choose: id => { choose(id); if (raw)
                    location.hash = '#grab'; }, close: () => show(false) })] });
}
function Content({ page, raw, chain, open }) {
    const s = useEnvelope(chain, open);
    const f = s.feedback;
    return _jsxs(_Fragment, { children: [s.warning && _jsx("div", { className: "notice", children: s.warning }), s.gate === '切换网络' && _jsxs("button", { className: "notice", onClick: open, children: ["\u94B1\u5305\u7F51\u7EDC\u4E0D\u5339\u914D\uFF0C\u70B9\u51FB\u5207\u6362\u81F3 ", nameOf(chain)] }), f && _jsxs("div", { role: "status", className: 'notice ' + (f.success ? 'success' : ''), children: [f.text, " ", f.hash && _jsx(Tx, { hash: f.hash, chain: chain }), " ", f.id && page === 'send' && _jsxs(_Fragment, { children: [_jsx(Share, { id: f.id, chain: chain }), _jsx("a", { href: link(f.id, chain), children: "\u67E5\u770B\u7EA2\u5305 \u2192" })] })] }), page === 'send' ? _jsx(Create, { s: s }) : page === 'mine' ? _jsx(Mine, { s: s }) : _jsx(Detail, { raw: raw, s: s })] });
}
export function Packet({ children, label = '恭喜发财，大吉大利', celebrate = false }) {
    return _jsxs("div", { className: 'packet ' + (celebrate ? 'celebrate' : ''), children: [_jsx("div", { className: "flap" }), _jsx("div", { className: "wish", children: label }), children, _jsx("div", { className: "seal", children: "\u4E00\u706F\u7EA2\u5305" })] });
}
export function Risk() { return _jsx("p", { className: "risk", children: "\u62FC\u624B\u6C14\u4F7F\u7528\u53EF\u9884\u6D4B\u3001\u53EF\u64CD\u7EB5\u7684\u94FE\u4E0A\u4F2A\u968F\u673A\u6570\uFF0C\u4EC5\u4F9B\u6D4B\u8BD5\u7F51\u6F14\u793A\u3002" }); }
function Create({ s }) {
    const [money, amount] = useState('');
    const [num, count] = useState('');
    const [equal, split] = useState(false);
    const [duration, set] = useState('86400');
    const value = /^\d{1,60}(\.\d{1,18})?$/.test(money) ? parseEther(money) : 0n;
    const n = /^[1-9]\d{0,59}$/.test(num) ? BigInt(num) : 0n;
    const error = !value ? '请输入正数金额，最多 18 位小数' : !n ? '请输入正整数份数' : value < n ? '每份至少需要 1 wei' : '';
    return _jsxs("div", { className: "layout", children: [_jsxs("section", { className: "panel form", children: [_jsxs("div", { className: "flex items-center gap-3", children: [_jsx("span", { className: "icon", children: _jsx(Gift, { size: 22 }) }), _jsx("h1", { children: "\u53D1\u7EA2\u5305" })] }), _jsx("div", { className: "choices", children: [false, true].map(v => _jsxs("button", { className: equal === v ? 'selected' : '', onClick: () => split(v), children: [v ? _jsx(Equal, { size: 18 }) : _jsx(Shuffle, { size: 17 }), v ? '等额红包' : '拼手气红包'] }, String(v))) }), _jsxs("label", { children: ["\u7EA2\u5305\u603B\u91D1\u989D", _jsxs("div", { className: "field", children: [_jsx("input", { inputMode: "decimal", placeholder: "0.00", value: money, onChange: e => amount(e.target.value) }), "ETH"] })] }), _jsxs("label", { children: ["\u7EA2\u5305\u4EFD\u6570", _jsxs("div", { className: "field", children: [_jsx("input", { inputMode: "numeric", placeholder: "\u8BF7\u8F93\u5165\u4EFD\u6570", value: num, onChange: e => count(e.target.value) }), "\u4E2A"] })] }), _jsxs("label", { children: ["\u6709\u6548\u65F6\u95F4", _jsxs("div", { className: "field", children: [_jsx(Clock3, { size: 18 }), _jsx("select", { value: duration, onChange: e => set(e.target.value), children: Object.entries({ 60: '1 分钟', 3600: '1 小时', 86400: '24 小时', 259200: '3 天', 604800: '7 天' }).map(([k, v]) => _jsx("option", { value: k, children: v }, k)) })] })] }), (money && !value || num && !n || money && num && error) ? _jsx("strong", { children: error }) : equal ? _jsxs("p", { className: "risk", children: ["\u6BCF\u4EFD ", n ? formatEther(value / n) : '—', " ETH\uFF0C\u5C3E\u4EFD\u5305\u542B\u4F59\u6570\u3002"] }) : _jsx(Risk, {}), _jsxs("button", { className: "primary", disabled: s.busy || (!s.gate && !!(s.warning || error)), onClick: () => s.gate ? s.open() : s.submit({ functionName: 'createRedEnvelope', args: [n, equal, BigInt(Math.floor(Date.now() / 1000)) + BigInt(duration)], value }), children: [_jsx(Send, { size: 18 }), s.busy ? '交易处理中…' : s.gate ? s.gate + (s.account ? '' : '发红包') : '发红包'] })] }), _jsxs("aside", { children: [_jsxs(Packet, { children: [_jsx("div", { className: "coin", children: "\u5F00" }), _jsxs("div", { className: "preview", children: [_jsxs("b", { children: [value ? formatEther(value) : '0.00', " ", _jsx("small", { children: "ETH" })] }), _jsxs("span", { children: [equal ? '等额' : '拼手气', "\u7EA2\u5305 \u00B7 ", String(n), " \u4EFD"] })] })] }), _jsx("div", { className: "caption", children: "\u7EA2\u5305\u9884\u89C8" })] })] });
}
