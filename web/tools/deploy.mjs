// Deploys contracts/course_back.py to GenLayer Studio from a throwaway account funded by Studio's faucet, waits
// until it is FINALIZED, and prints only the contract address. No key is printed or written.
import { createClient, createAccount } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { generatePrivateKey } from "viem/accounts";
import { readFileSync } from "node:fs";

const RPC = "https://studio.genlayer.com/api";
const rpc = async (method, params) => (await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json()).result;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const account = createAccount(generatePrivateKey());
const client = createClient({ chain: studionet, account });
await rpc("sim_fundAccount", { account_address: account.address, amount: 20e18 });
await sleep(5000);
const q = await client.estimateTransactionFees();
const fees = { distribution: q.distribution, ...(q.messageAllocations ? { messageAllocations: q.messageAllocations } : {}), feeValue: q.feeValue };
const code = readFileSync(new URL("../../contracts/course_back.py", import.meta.url), "utf8");
const tx = await client.deployContract({ code, args: [], leaderOnly: false, fees });
console.log("deploy tx", tx);
for (let i = 0; i < 200; i++) {
  await sleep(4000);
  const t = await rpc("eth_getTransactionByHash", [tx]);
  if (t?.status === "FINALIZED") {
    console.log(t.txExecutionResultName, "contract", t.data?.contract_address || t.to_address);
    process.exit(0);
  }
}
console.log("not final after 13 minutes");
