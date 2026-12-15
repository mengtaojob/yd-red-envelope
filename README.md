# 一灯红包 · YD Red Envelope

2026 年 12 月 12 日 Web3 作业。一个无需管理员的 Solidity 合约管理多组 ETH 红包。React 应用直接读写链上状态，无数据库、无托管后台。**仅供本地和 Ethereum Sepolia 学习，禁止投入真实资产。** 拼手气伪随机可预测、可操纵。

本地已通过 29 组自动化测试、三账户脚本和 Chrome 两账户界面联调。浏览器测试使用注入的 Hardhat 测试账户。已通过 Chrome MetaMask 部署到 Sepolia，完成源码验证，并通过前端实际发送和领取拼手气红包。详见 [验收清单](docs/作业验收清单.md)。

| 网络 | Chain ID | 部署信息 |
|---|---|---|
| Hardhat | 31337 | 本次首次部署 `0x5FbDB2315678afecb367f032d93F642f64180aa3`，区块 1 |
| Ethereum Sepolia | 11155111 | [0x3B617fe1A156459642652cfDf7ACdDDA1B58C7f4](https://sepolia.etherscan.io/address/0x3B617fe1A156459642652cfDf7ACdDDA1B58C7f4#code) · 已验证，完全匹配 |

本地部署交易 `0xdd9d40d0dee8be51d6d572bba48325288771b03d9aa24be4d37333753c398a55`。本地链重启会清空数据，实际地址以部署脚本写入的 JSON 为准。

## 漫画架构图

![一灯红包的开发部署、前端交互与红包业务流程](docs/architecture.png)

[查看可编辑的 SVG 矢量图](docs/architecture.svg) · 红色箭头表示签名写入，蓝色表示查询，黄色回程表示前端读取回执并刷新。图中金额取自红包 #1 首次领取后的记录。

## Sepolia 作业实测

2026 年 12 月 15 日，同一 MetaMask 账户[创建红包 #1](https://sepolia.etherscan.io/tx/0xa90c267804614b2d523298d9e63afda8eb68b290538209f33d7764c936d2077f)（拼手气、2 份、1 小时），并[领取第一份](https://sepolia.etherscan.io/tx/0x1d58e8df8337762aeecc59c844819c441728fb42edf0772250d5a73d4cb30714)。领取后页面显示 1/2，当前账户不可重复领取。已领 0.000994917350510302 ETH 加当时剩余 0.000005082649489698 ETH，正好等于 0.001 ETH。Gas 由钱包另付。

## 项目和版本

| 部分 | 本次锁定版本 |
|---|---|
| 环境 | macOS、Node 22.23.5、pnpm 10.32.0、Git 2.56.1、TypeScript 5.9.3 |
| 合约 | Hardhat 3.25.0、toolbox-viem 5.0.7、solc 0.8.21、OpenZeppelin Contracts 5.0.2 |
| 前端 | React / React DOM 19.3.1、Vite 8.4.3、wagmi 3.7.12、viem 2.58.13、TanStack Query 5.108.7 |
| 样式 | Tailwind CSS 4.3.5、Lucide React 1.92.0 |

```text
contracts/
  contracts/YdRedEnvelope.sol    主合约
  contracts/TestReceiver.sol     仅测试拒收和重入
  hardhat.config.ts              编译、网络和验证
  test/envelope.ts               node:test + Hardhat viem
  scripts/                       ABI、部署、多账户验收
frontend/src/
  abi/                           自动生成的常量 ABI
  config/                        钱包、地址和错误翻译
  App.tsx / Wallet.tsx           导航、发送与钱包
  Records.tsx / useEnvelope.ts   详情、历史和交易
docs/                            原理、部署、验收
```

## 从课堂合约到多红包

构造函数只在部署时执行一次。将业务初始化移入公开 payable 函数后，钱包每次发送一笔带 ETH 的交易就能创建红包。部署无需参数和充值，仍需支付部署 Gas。所有用户共享一个合约地址，每笔红包按自增 ID 保存自己的发送人、金额、份数和截止时间。前端用同一份 ABI 就能展示所有记录。

- 创建要求份数大于零、金额至少等于份数（单位 wei）、截止秒晚于出块时间。ID 从 1 开始。
- 等额按初始总额整除初始份数，末份拿全部余款。例如 11 wei 分 3 份得到 3、3、5。
- 拼手气在 1 到 min(2 × floor(剩余金额 / 剩余份数), 剩余金额 − 剩余份数 + 1) 中取值，最后一份直接清空。链上输入能被观察、选择或操纵，合约调用方还可回滚不满意的结果。没有 VRF，不具备公平抽奖保证。
- 领取条件为区块时间严格早于截止秒。同一地址每包一次，发送人也能领取。到期后只有发送人能指定有效地址收回余款，界面默认原路退回。
- 每次转账先校验、更新账本、再外部调用。OpenZeppelin 重入锁覆盖全部写入口，接收方拒收会整体回滚。无管理员提款口。每包始终满足初始金额 = 已领取总额 + 未领余额 + 已退款额。

更多例子见 [智能合约学习笔记](docs/智能合约学习笔记.md) 和 [前端链上交互学习笔记](docs/前端链上交互学习笔记.md)。

## 本地启动

在项目根目录使用上表 Node 和 pnpm 版本。若已在运行本项目节点，可直接使用现有地址，避免重复部署。

```sh
pnpm install --frozen-lockfile
pnpm compile
pnpm test
pnpm exec tsc -p contracts
pnpm -C contracts node
```

保持节点终端运行。Hardhat 默认展示公开的开发账户信息，切勿向其发送真实资产或在测试网上复用。另开终端回到根目录执行下列命令。

```sh
pnpm -C contracts local
pnpm -C contracts smoke
pnpm lint
pnpm build
pnpm dev
```

部署脚本会校验链、余额、回执和代码，并为本地链设置 4 秒间隔出块。smoke 创建一份 0.01 ETH 的拼手气红包，另两个账户分别领取。构建命令先运行前端类型检查再输出 frontend/dist。浏览器打开 [开发页面](http://127.0.0.1:5173/) 或 Vite 打印的地址。重新编译后如修改了合约，应重新部署并刷新前端。

### Chrome 和 MetaMask

1. 在 MetaMask 新建专门的测试账户，手动添加 Hardhat 网络，RPC 填 `http://127.0.0.1:18545`，Chain ID 填 31337，货币符号 ETH。已有同 ID 的 Anvil 时核对活动 RPC，本项目刻意避开 8545。
2. 复制测试账户**公开地址**，把下行占位符换成该地址。脚本只在本地转入 1 ETH。第二个账户也需少量 Gas。
   ```sh
   LOCAL_TO=0x替换为测试账户公开地址 pnpm -C contracts smoke
   ```
3. 点击连接钱包，选择 MetaMask 并在扩展中确认。点击地址可看余额、切换账户或断开。支持 EIP-6963 的 Keplr 会显示在列表，若没有 EVM 支持或无法切换链，改选 MetaMask。
4. 在发红包页输入 0.02 ETH、2 份、等额、1 分钟。核对链和金额再确认交易。等成功提示出现，复制领取链接。
5. 换账户进入链接，或在抢红包页输入 ID。点击金色“开”，确认后核对领取记录和钱包余额变化，实际净变化需扣 Gas。
6. 留一份不领，过期后切回发送账户，在我的红包 → 我发出的 → 退回剩余金额至当前钱包，签名并核对已退款。领取历史可从我领取的查看。拼手气可另开一包操作。

## Sepolia 和开源

当前默认连接 Sepolia。本地测试请在应用网络菜单中选择 Hardhat 本地。

[部署交易 0xee8174f6800e0867bdeeddc4defd45d48a024c2a9b87bf10d708aae4091f7c78](https://sepolia.etherscan.io/tx/0xee8174f6800e0867bdeeddc4defd45d48a024c2a9b87bf10d708aae4091f7c78) 位于区块 12342651，转入 0 ETH，实际手续费 0.010128894430751232 SepoliaETH。本次使用本地 deploy.html 和 MetaMask 签名，通过 Etherscan 网页上传 Hardhat 标准 JSON 输入完成验证。无需重复部署。

如需独立部署新实例，先按 [部署与验证指南](docs/部署与验证指南.md) 在本地配置加密 keystore、准备测试币。**只有本人确认环境就绪后才执行** `pnpm -C contracts sepolia`。验证使用 `pnpm -C contracts exec hardhat verify etherscan --network sepolia --build-profile default 合约地址`，无构造参数。检查浏览器源码和参数，再构建前端并按上述流程在 Sepolia 复测。任何 VITE_ 参数均视为公开信息。

## 常见问题

- **无法连接节点或合约不匹配**。检查端口、链 ID 和 RPC。节点重启后重新执行 local，重启 Vite。相同地址可在不同网络出现，必须核对链。
- **余额不足或签名取消**。预留 Gas，确认账户已获测试币。签名被拒可重新发起。已有交易哈希时应先查结果，防止重复创建。
- **倒计时归零但不能退款**。链上检查以新区块为准，等下一次出块并刷新。1 分钟有效期包含等待钱包签名的时间。
- **好友打不开链接**。127.0.0.1 仅本机可访问。跨设备需使用对方可访问的前端地址并选择同一网络和合约。不要把开发节点暴露到公网。
- **构建提示大文件**。当前 viem 和钱包依赖使主包超过 500 KB，属于构建提示。首次加载受网络影响。
- **查询不到交易**。前端按交易所在区块查事件，RPC 限流时可稍后重试。本地交易不在 Etherscan 上。

可对照 [Hardhat 3 入门](https://hardhat.org/docs/getting-started) 与 [wagmi React 入门](https://wagmi.sh/react/getting-started) 阅读代码。
