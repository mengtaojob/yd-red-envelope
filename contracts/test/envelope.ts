import { test } from "node:test";
import assert from "node:assert/strict";
import { network } from "hardhat";
import { zeroAddress, toFunctionSelector } from "viem";
const {
  viem,
  networkHelpers: { time },
} = await network.create();
const users = await viem.getWalletClients();
const [a, b, c] = users.map((w) => w.account.address);
const rpc = await viem.getPublicClient();
const fails = viem.assertions.revertWithCustomError;
async function setup() {
  const app = await viem.deployContract("YdRedEnvelope");
  const end = BigInt(await time.latest()) + 500n;
  const create = (value = 11n, n = 3n, equal = true, t = end, account = a) =>
    app.write.createRedEnvelope([n, equal, t], { value, account });
  const grab = (account = b, id = 1n) => app.write.grab([id], { account });
  const refund = (account = a, to = c) =>
    app.write.refundExpired([1n, to], { account });
  const info = async (id = 1n) => (await app.read.detail([id]))[0];
  const status = async () => (await app.read.detail([1n]))[1];
  const balance = () => rpc.getBalance({ address: app.address });
  return { app, create, grab, refund, info, status, end, balance };
}
test("空部署", async () => {
  const { app, balance } = await setup();
  assert.equal(await balance(), 0n);
  assert.equal(await app.read.total(), 0n);
});
for (const equal of [true, false])
  test(equal ? "创建等额" : "创建随机", async () => {
    const { create, info, end, app } = await setup();
    await create(11n, 3n, equal);
    const e = await info();
    assert.deepEqual(
      [e.sender.toLowerCase(), e.amount, e.count, e.deadline, e.equalSplit],
      [a.toLowerCase(), 11n, 3n, end, equal],
    );
    assert.equal(await app.read.total(), 1n);
  });
for (const [n, value, err] of [
  [0n, 1n, "InvalidCount"],
  [3n, 2n, "InsufficientAmount"],
  [1n, 0n, "InsufficientAmount"],
] as const)
  test(err + value, async () => {
    const { create, app } = await setup();
    await fails(create(value, n), app, err);
  });
test("截止秒创建失败", async () => {
  const { end, create, app } = await setup();
  await time.setNextBlockTimestamp(end);
  await fails(create(), app, "InvalidDeadline");
});
test("不存在", async () => {
  const { grab, app, refund } = await setup();
  await fails(grab(), app, "Missing");
  await fails(refund(), app, "Missing");
});
test("同地址跨包领取及资金隔离", async () => {
  const { create, grab, info, balance, app, end, refund } = await setup();
  await create();
  await create(4n, 2n, true, end + 100n, b);
  await grab();
  await grab(b, 2n);
  assert.equal((await info(2n)).remaining, 2n);
  assert.deepEqual((await app.read.history([b, false, 0n]))[0], [2n, 1n]);
  await time.increaseTo(end);
  await refund();
  assert.equal(await balance(), 2n);
  await grab(c, 2n);
  assert.equal(await balance(), 0n);
});
test("重复领取", async () => {
  const { create, grab, app } = await setup();
  await create();
  await grab();
  await fails(grab(), app, "AlreadyGrabbed");
});
test("固定等额和尾款、领完状态及记录", async () => {
  const { create, grab, app, status, end, refund } = await setup();
  await create();
  for (const who of [a, b, c]) await grab(who);
  assert.deepEqual(
    (await app.read.claims([1n, 0n])).map((x) => x.amount),
    [5n, 3n, 3n],
  );
  assert.equal(await status(), 1);
  await fails(grab(), app, "SoldOut");
  await time.increaseTo(end);
  await fails(refund(), app, "SoldOut");
});
test("正好过期不可领", async () => {
  const { create, end, grab, app } = await setup();
  await create();
  await time.setNextBlockTimestamp(end);
  await fails(grab(), app, "Expired");
});
test("越权退款", async () => {
  const { create, refund, end, app } = await setup();
  await create();
  await time.increaseTo(end);
  await fails(refund(b), app, "Unauthorized");
});
test("提前退款", async () => {
  const { create, refund, app } = await setup();
  await create();
  await fails(refund(), app, "TooEarly");
});
test("无效收款人", async () => {
  const { create, refund, app, end } = await setup();
  await create();
  await time.increaseTo(end);
  for (const addr of [zeroAddress, app.address])
    await fails(refund(a, addr), app, "InvalidRecipient");
});
test("截止秒退回余款并拒绝重复退款", async () => {
  const { create, refund, grab, end, info, status, app } = await setup();
  await create();
  await grab();
  const before = await rpc.getBalance({ address: c });
  await time.setNextBlockTimestamp(end);
  await refund();
  assert.equal((await rpc.getBalance({ address: c })) - before, 8n);
  assert.equal(await status(), 3);
  assert.equal((await info()).refunded, 8n);
  await fails(refund(), app, "SoldOut");
});
test("领取和退款拒收时回滚", async () => {
  const { create, app, info, refund, end, status } = await setup();
  const probe = await viem.deployContract("TestReceiver");
  await create();
  const initial = await info();
  await fails(probe.write.take([app.address, false]), app, "TransferFailed");
  assert.deepEqual(await info(), initial);
  assert.equal((await app.read.claimOf([1n, probe.address])).amount, 0n);
  await time.increaseTo(end);
  await fails(refund(a, probe.address), app, "TransferFailed");
  assert.deepEqual(await info(), initial);
  assert.equal(await status(), 2);
});
test("跨包回调被重入锁拦截", async () => {
  const { create, app, info } = await setup();
  const probe = await viem.deployContract("TestReceiver");
  await create();
  await create();
  await probe.write.take([app.address, true]);
  assert.equal(
    await probe.read.reason(),
    toFunctionSelector("ReentrancyGuardReentrantCall()"),
  );
  assert.equal((await info(2n)).remaining, 11n);
});
test("分页边界", async () => {
  const { create, app } = await setup();
  for (let i = 0; i < 11; i++) await create();
  assert.equal((await app.read.history([a, true, 0n]))[0].length, 10);
  assert.deepEqual(await app.read.history([a, true, 10n]), [[1n], 11n]);
  assert.deepEqual(await app.read.history([a, true, 11n]), [[], 11n]);
});
for (const [value, n] of [
  [1n, 1n],
  [9n, 9n],
  [10n, 9n],
  [31n, 6n],
  [10n ** 18n, 11n],
] as const)
  for (const equal of [true, false])
    test("守恒 " + [value, n, equal], async () => {
      const { create, grab, app, info, balance } = await setup();
      await create(value, n, equal);
      let sum = 0n;
      for (const w of users.slice(0, Number(n))) {
        const before = await info();
        const account = w.account.address;
        await grab(account);
        const { amount } = await app.read.claimOf([1n, account]);
        sum += amount;
        assert(amount >= 1n);
        if (before.left === 1n) assert.equal(amount, before.remaining);
        else if (equal) assert.equal(amount, value / n);
        else assert(amount <= 2n * (before.remaining / before.left));
        const e = await info();
        assert(e.remaining >= e.left);
        assert.equal(sum + e.remaining + e.refunded, value);
        assert.equal(await balance(), e.remaining);
      }
      assert.equal(sum, value);
    });
