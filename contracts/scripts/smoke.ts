import { network } from "hardhat";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import {
  parseEther,
  parseEventLogs,
  type Hash,
  isAddress,
  zeroAddress,
} from "viem";
const { viem, networkName } = await network.create();
const rpc = await viem.getPublicClient();
assert(networkName === "localhost" && (await rpc.getChainId()) === 31337);
const [sender, b, c] = await viem.getWalletClients();
async function confirm(hash: Hash) {
  const receipt = await rpc.waitForTransactionReceipt({ hash });
  assert.equal(receipt.status, "success");
  return receipt.logs;
}
const to = process.env.LOCAL_TO;
if (to !== undefined) {
  assert(isAddress(to) && to !== zeroAddress, "请填写有效的本地钱包地址");
  await confirm(await sender.sendTransaction({ to, value: parseEther("1") }));
  console.log("已向本地地址转入 1 ETH", to);
} else {
  const { address } = JSON.parse(
    readFileSync("../frontend/src/config/31337.json", "utf8"),
  );
  const app = await viem.getContractAt("YdRedEnvelope", address);
  const deadline = (await rpc.getBlock()).timestamp + 3600n;
  const logs = await confirm(
    await app.write.createRedEnvelope([2n, false, deadline], {
      value: parseEther("0.01"),
    }),
  );
  const [
    {
      args: { id, amount },
    },
  ] = parseEventLogs({ abi: app.abi, eventName: "Created", logs });
  for (const wallet of [b, c])
    await confirm(
      await app.write.grab([id], { account: wallet.account.address }),
    );
  const [e, status] = await app.read.detail([id]);
  const claims = await app.read.claims([id, 0n]);
  assert.equal(status, 1);
  assert.equal(e.remaining, 0n);
  assert.equal(claims.length, 2);
  assert.equal(claims[0].amount + claims[1].amount, amount);
  console.log(
    "本地拼手气红包",
    id,
    "已领完，两份金额（wei）",
    claims.map((r) => r.amount),
  );
}
