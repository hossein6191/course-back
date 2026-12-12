// Hands every wording of lib/samples.ts to the real validators once, on the contract named in CONTRACT, with
// throwaway accounts funded by Studio's faucet. Prints the mask and outcome of each. No key is printed.
import { createAccount, createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { generatePrivateKey } from "viem/accounts";

import { DEMO } from "../lib/demo-script.ts";
import { PARTS } from "../lib/samples.ts";

const CONTRACT = process.env.CONTRACT;
if (!CONTRACT) throw new Error("name the contract in CONTRACT");
const GEN = 10n ** 18n;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let gate = Promise.resolve();
const slot = () => (gate = gate.then(() => sleep(1200)));
async function rpc(method, params) {
  for (let i = 0; ; i++) {
    await slot();
    try {
      const j = await (await fetch("https://studio.genlayer.com/api", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json();
      if (j.error) throw new Error(j.error.message);
      return j.result;
    } catch (e) {
      if (i >= 8) throw e;
      await sleep(5000);
    }
  }
}
async function account() {
  const a = createAccount(generatePrivateKey());
  await rpc("sim_fundAccount", { account_address: a.address, amount: 10e18 });
  return createClient({ chain: studionet, account: a });
}
async function send(client, functionName, args, value = 0n) {
  let tx;
  for (let i = 0; ; i++) {
    await slot();
    try {
      const q = await client.estimateTransactionFees();
      const fees = { distribution: q.distribution, ...(q.messageAllocations ? { messageAllocations: q.messageAllocations } : {}), feeValue: q.feeValue };
      tx = await client.writeContract({ address: CONTRACT, functionName, args, value, fees });
      break;
    } catch (e) {
      if (i >= 5) throw e;
      await sleep(8000);
    }
  }
  for (let i = 0; i < 150; i++) {
    await sleep(8000);
    const t = await rpc("eth_getTransactionByHash", [tx]);
    if (t?.status !== "FINALIZED") continue;
    const lr = t.consensus_data?.leader_receipt;
    const msg = Buffer.from((Array.isArray(lr) ? lr[0] : lr).result, "base64").toString("utf8");
    const at = msg.indexOf("{");
    return t.txExecutionResultName === "FINISHED_WITH_RETURN" && at >= 0 ? JSON.parse(msg.slice(at)) : { error: msg.slice(0, 200) };
  }
  return { error: "not final in 20 minutes: " + tx };
}

const sponsor = await account();
console.log("sponsor credit", JSON.stringify(await send(sponsor, "deposit", [], 2n * GEN)).slice(0, 120));
const course = {};
for (const l of ["en", "fa"]) {
  const r = await send(sponsor, "open_course", [DEMO[l].title, DEMO[l].question, DEMO[l].ideas.join(" | "), GEN / 100n, 0n, 20, 86400]);
  course[l] = r.course;
  console.log("course", l, r.course ?? r.error);
}
const jobs = [];
for (const l of ["en", "fa"]) {
  const p = PARTS[l];
  for (let i = 0; i < 3; i++) {
    const other = l === "en" ? "fa" : "en";
    jobs.push({ name: `full ${l} ${i}`, want: "pass", c: i === 2 ? other : l, text: [p.open[i], p.redo[i], p.rule[i], p.appeal[i]].join(" ") });
    jobs.push({ name: `partial ${l} ${i}`, want: "fail", c: l, text: [p.open[3], p.rule[i], p.redo[(i + 1) % 3]].join(" ") });
    jobs.push({ name: `wrong ${l} ${i}`, want: "fail", c: l, text: [p.open[i], p.wrong[i], p.appeal[(i + 1) % 3], p.rule[(i + 2) % 3]].join(" ") });
  }
}
await Promise.all(
  jobs.map(async (j) => {
    try {
      const me = await account();
      await send(me, "deposit", [], GEN / 10n);
      const e = await send(me, "enroll", [course[j.c]]);
      const r = await send(me, "submit", [e.enrollment, j.text]);
      console.log(r.outcome === j.want ? "OK  " : "MISS", j.name, "in", j.c, r.mask ?? "", r.outcome ?? r.error);
    } catch (e) {
      console.log("ERR ", j.name, String(e.message).slice(0, 160));
    }
  }),
);
console.log("done");
