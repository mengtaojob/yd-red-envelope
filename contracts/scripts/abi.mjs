import { readFileSync, writeFileSync } from "node:fs";
const { abi } = JSON.parse(
  readFileSync(
    "artifacts/contracts/YdRedEnvelope.sol/YdRedEnvelope.json",
    "utf8",
  ),
);
writeFileSync(
  "../frontend/src/abi/envelope.ts",
  "// pnpm compile 自动生成\nexport const abi = " +
    JSON.stringify(abi, null, 2) +
    " as const\n",
);
