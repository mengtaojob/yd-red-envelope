import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { useConnectors, useConnection, useBalance } from 'wagmi';
import { connect, disconnect, switchChain } from 'wagmi/actions';
import { formatEther } from 'viem';
import { X, WalletCards } from 'lucide-react';
import { config, message, nameOf } from './config';
export function Wallet({ chain, choose, close }) {
    const { address, chainId, connector } = useConnection();
    const balance = useBalance({ address, chainId: chain, query: { enabled: !!address && chainId === chain, refetchInterval: 5000 } });
    const [error, set] = useState('');
    const [busy, wait] = useState(false);
    const connectors = useConnectors();
    const list = connectors.filter(c => c.id !== 'metaMask' || !connectors.some(x => x.id === 'io.metamask')).sort((a, b) => Number(/metamask/i.test(b.name)) - Number(/metamask/i.test(a.name)));
    async function run(fn, keplr = false) {
        wait(true);
        set('');
        try {
            await fn();
            close();
        }
        catch (e) {
            set(keplr ? 'Keplr 可能不支持该 EVM 网络，请断开并选择 MetaMask。' : message(e));
        }
        finally {
            wait(false);
        }
    }
    return _jsx("div", { className: "veil", onClick: close, children: _jsxs("section", { role: "dialog", "aria-label": "\u94B1\u5305\u7BA1\u7406", className: "panel modal", onClick: e => e.stopPropagation(), children: [_jsx("button", { className: "float-right", onClick: close, "aria-label": "\u5173\u95ED", children: _jsx(X, {}) }), _jsx("h2", { children: address ? '我的钱包' : '连接钱包' }), address && _jsxs(_Fragment, { children: [_jsxs("p", { children: [connector?.name, " \u00B7 ", nameOf(chainId)] }), _jsx("p", { className: "break-all", children: address }), _jsx("b", { children: balance.data && formatEther(balance.data.value) + ' ETH' })] }), _jsx("p", { children: "\u5E94\u7528\u7F51\u7EDC" }), _jsx("div", { className: "choices", children: [31337, 11155111].map(id => _jsx("button", { className: chain === id ? 'selected' : '', disabled: busy, onClick: () => { choose(id); if (address)
                            run(() => switchChain(config, { chainId: id }), /keplr/i.test(connector?.name || '')); }, children: nameOf(id) }, id)) }), address ? _jsxs(_Fragment, { children: [_jsx("button", { className: "line", disabled: busy, onClick: () => run(async () => { const provider = await connector.getProvider(); await provider.request({ method: 'wallet_requestPermissions', params: [{ eth_accounts: {} }] }); }), children: "\u5207\u6362\u8D26\u6237" }), _jsx("button", { className: "line", onClick: () => run(() => disconnect(config)), children: "\u65AD\u5F00\u94B1\u5305" }), _jsx("p", { children: "\u4E5F\u53EF\u5728\u94B1\u5305\u6269\u5C55\u5185\u5207\u6362\u8D26\u6237\u3002\u5982 Keplr \u65E0\u6CD5\u5207\u6362\uFF0C\u8BF7\u65AD\u5F00\u5E76\u9009\u62E9 MetaMask\u3002" })] }) : _jsxs(_Fragment, { children: [list.map(c => _jsxs("button", { disabled: busy, className: "line", onClick: () => run(() => connect(config, { connector: c, chainId: chain }), /keplr/i.test(c.name)), children: [_jsx(WalletCards, { size: 18 }), c.name] }, c.uid)), _jsx("p", { children: "\u4F18\u5148\u4F7F\u7528 MetaMask\u3002Keplr \u9700\u542F\u7528 EVM \u5E76\u652F\u6301\u76EE\u6807\u7F51\u7EDC\u3002" })] }), busy && _jsx("p", { children: "\u8BF7\u5728\u94B1\u5305\u4E2D\u786E\u8BA4\u2026" }), _jsx("strong", { children: error })] }) });
}
