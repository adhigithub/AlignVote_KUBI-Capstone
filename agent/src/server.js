// The agent's API for the website.   npm run server   →   http://localhost:4001
//
//   GET  /api/config              chain, contract address, agent address
//   GET  /api/proposals           proposals the agent has read (with each AI's reading)
//   GET  /api/decisions?user=0x   the agent's decision on each proposal for this user
//   GET  /api/votes?user=0x       this user's votes on-chain (by the agent or by themselves)
//   GET  /api/rules?user=0x       this user's saved rules + on-chain status
//   POST /api/rules               { user, rules } → saves rules, returns the fingerprint to seal on-chain
//   POST /api/run                 { space?: "uniswapgovernance.eth", examples?: true, count?: 1 } → agent reads + votes
//                                 { proposals: [{ key, dao, title, body }] } → read proposals a DAO site sends (KUBI)
//   POST /api/tamper              { user, proposalId } → demo: a "hacked" agent tries to flip a vote; shows each attempt failing
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { ethers } from "ethers";
import { wallet, alignVote, networkName, networkFile, rpcUrl, txLink, ROOT, STATUS } from "./chain.js";
import { TOPICS } from "./topics.js";
import { rulesHash, newSalt, toWeights, makeReceipt, CHOICE } from "./zk.js";
import { getProposals } from "./snapshot.js";
import { runAgent } from "./pipeline.js";
import * as store from "./store.js";

if (fs.existsSync(path.join(ROOT, ".env"))) process.loadEnvFile(path.join(ROOT, ".env"));
const PORT = Number(process.env.PORT || 4001);
const CHAIN_IDS = { local: 31337, baseSepolia: 84532, amoy: 80002 };

// Errors the ZK verifier contract (Verifier.sol) throws when a proof is wrong, by selector
const VERIFIER_ERRORS = Object.fromEntries(
  ["SumcheckFailed", "ShpleminiFailed", "ConsistencyCheckFailed", "PublicInputsLengthWrong", "ProofLengthWrongWithLogN",
    "PointAtInfinity", "ValueGeFieldOrder", "ValueGeGroupOrder", "ValueGeLimbMax", "GeminiChallengeInSubgroup"]
    .map((name) => [ethers.id(`${name}()`).slice(0, 10), name]),
);

const DEFAULT_RULES = JSON.parse(fs.readFileSync(path.join(ROOT, "rules.json"), "utf8"));

function userParam(url) {
  const u = url.searchParams.get("user");
  if (!u || !ethers.isAddress(u)) throw httpError(400, "Add ?user=0x... (a wallet address)");
  return ethers.getAddress(u);
}

const routes = {
  "GET /api/config": () => {
    const dep = JSON.parse(fs.readFileSync(networkFile("deployment"), "utf8"));
    return {
      network: networkName(),
      chainId: CHAIN_IDS[networkName()],
      rpcUrl: rpcUrl(),
      explorer: txLink("x")?.replace(/\/tx\/x$/, "") ?? null,
      alignVote: dep.alignVote,
      agent: wallet("AGENT_PRIVATE_KEY").address,
      topics: TOPICS,
    };
  },

  "GET /api/proposals": () =>
    store.load().proposals.map(({ key, ...p }) => ({ ...p, source: key, txLink: txLink(p.txHash) })).reverse(),

  "GET /api/decisions": (url) => {
    const user = userParam(url);
    return store.load().decisions.filter((d) => d.user === user).map((d) => ({ ...d, txLink: d.txHash ? txLink(d.txHash) : null }));
  },

  "GET /api/votes": async (url) => {
    const user = userParam(url);
    const { proposals, decisions } = store.load();
    const contract = alignVote(wallet("AGENT_PRIVATE_KEY"));
    const hash = await contract.rulesHash(user);
    const out = [];
    for (const p of proposals) {
      const v = await contract.votes(p.id, user);
      if (Number(v.status) === 0) continue;
      const d = decisions.find((x) => x.user === user && x.proposalId === p.id);
      const byAgent = d?.status === "voted" && Number(v.choice) === (d.vote === "YES" ? 1 : 2);
      out.push({
        proposalId: p.id,
        title: p.title,
        vote: Number(v.choice) === 1 ? "YES" : "NO",
        castAt: Number(v.castAt) * 1000,
        status: STATUS[Number(v.status)],
        byAgent,
        rulesHash: hash,
        scores: p.scores,
        txHash: byAgent ? d.txHash : null,
        txLink: byAgent ? txLink(d.txHash) : null,
      });
    }
    return out.sort((a, b) => b.castAt - a.castAt);
  },

  // The raw ZK receipt, read back from the vote transaction it was sent in
  "GET /api/proof": async (url) => {
    const hash = url.searchParams.get("tx");
    if (!hash || !/^0x[0-9a-fA-F]{64}$/.test(hash)) throw httpError(400, "Add ?tx=0x... (a transaction hash)");
    const contract = alignVote(wallet("AGENT_PRIVATE_KEY"));
    const tx = await contract.runner.provider.getTransaction(hash);
    if (!tx) throw httpError(404, "Transaction not found");
    const call = contract.interface.parseTransaction({ data: tx.data });
    if (call?.name !== "castVoteFor") throw httpError(400, "Not an agent vote");
    const [user, id, choice, proof] = call.args;
    return {
      proof,
      bytes: (proof.length - 2) / 2,
      user,
      proposalId: Number(id),
      vote: Number(choice) === 1 ? "YES" : "NO",
      publicInputs: await contract.publicInputs(user, id, choice),
    };
  },

  "GET /api/rules": async (url) => {
    const user = userParam(url);
    const saved = store.load().users[user];
    const contract = alignVote(wallet("AGENT_PRIVATE_KEY"));
    const [onChainHash, perm] = await Promise.all([contract.rulesHash(user), contract.permissions(user)]);
    const agent = wallet("AGENT_PRIVATE_KEY").address;
    return {
      rules: saved?.rules ?? DEFAULT_RULES,
      saved: Boolean(saved),
      rulesHash: saved ? await rulesHash(saved.rules, saved.salt) : null,
      onChainHash: /^0x0+$/.test(onChainHash) ? null : onChainHash,
      agentOn: perm.agent.toLowerCase() === agent.toLowerCase() && Number(perm.expiry) * 1000 > Date.now(),
      agentExpiry: Number(perm.expiry) * 1000,
    };
  },

  "POST /api/rules": async (_url, body) => {
    if (!body.user || !ethers.isAddress(body.user)) throw httpError(400, "user must be a wallet address");
    const user = ethers.getAddress(body.user);
    const rules = Object.fromEntries(TOPICS.map((t) => [t, Number(body.rules?.[t] ?? 0)]));
    try {
      toWeights(rules); // checks every rule is a whole number from -5 to 5
    } catch (e) {
      throw httpError(400, e.message);
    }
    const salt = newSalt();
    store.update((d) => {
      d.users[user] = { rules, salt };
      // Re-decide anything not yet voted on, using the new rules
      d.decisions = d.decisions.filter((x) => x.user !== user || x.status === "voted");
    });
    return { rulesHash: await rulesHash(rules, salt) };
  },

  // Demo: pretend the agent was hacked and try to flip the user's vote. Nothing is changed:
  // attempts are simulated against the real contract (staticCall), so they cost nothing.
  "POST /api/tamper": async (_url, body) => {
    if (!body.user || !ethers.isAddress(body.user)) throw httpError(400, "user must be a wallet address");
    const user = ethers.getAddress(body.user);
    const id = Number(body.proposalId);
    const { users, proposals, decisions } = store.load();
    const p = proposals.find((x) => x.id === id);
    const d = decisions.find((x) => x.user === user && x.proposalId === id && x.status === "voted");
    if (!p || !users[user] || !d) throw httpError(400, "The agent hasn't voted on this proposal for you yet.");

    const honest = d.vote;
    const flipped = honest === "YES" ? "NO" : "YES";
    const contract = alignVote(wallet("AGENT_PRIVATE_KEY"));
    const why = (e) => {
      if (e.reason) return e.reason;
      const err = VERIFIER_ERRORS[e.data?.slice(0, 10)];
      return err ? `the ZK verifier found the proof invalid (${err})` : e.shortMessage || "rejected";
    };
    const steps = [];

    // 1. Ask the ZK circuit for a proof of the flipped vote
    try {
      await makeReceipt({ rules: users[user].rules, salt: users[user].salt, topicScores: p.scores, choice: flipped });
      steps.push({ attempt: `Make a proof that your rules say ${flipped}`, result: "Unexpected: a proof was made", blocked: false });
    } catch {
      steps.push({ attempt: `Make a proof that your rules say ${flipped}`, result: `Impossible. Your rules lead to ${honest}, so no ${flipped} proof can exist.`, blocked: true });
    }

    // 2. Reuse the real proof, but submit the flipped vote
    const tx = await contract.runner.provider.getTransaction(d.txHash);
    const proof = contract.interface.parseTransaction({ data: tx.data }).args[3];
    try {
      await contract.castVoteFor.staticCall(user, id, CHOICE[flipped], proof);
      steps.push({ attempt: `Reuse your real ${honest} proof, but submit ${flipped}`, result: "Unexpected: accepted", blocked: false });
    } catch (e) {
      steps.push({ attempt: `Reuse your real ${honest} proof, but submit ${flipped}`, result: `Contract rejected it: ${why(e)}`, blocked: true });
    }

    // 3. Submit a forged (random) proof
    try {
      await contract.castVoteFor.staticCall(user, id, CHOICE[flipped], ethers.hexlify(ethers.randomBytes((proof.length - 2) / 2)));
      steps.push({ attempt: `Forge a fake proof for ${flipped}`, result: "Unexpected: accepted", blocked: false });
    } catch (e) {
      steps.push({ attempt: `Forge a fake proof for ${flipped}`, result: `Contract rejected it: ${why(e)}`, blocked: true });
    }

    return { honest, flipped, steps };
  },

  "POST /api/run": async (_url, body) => {
    const count = Math.min(Number(body.count || 1), 5);
    let proposals = [];
    if (body.examples) {
      const dir = path.join(ROOT, "examples");
      proposals = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
    } else if (body.space) {
      proposals = await getProposals(String(body.space), count);
    } else if (Array.isArray(body.proposals)) {
      // Proposals from a DAO's own site (the KUBI voting page). Keep only plain text fields.
      proposals = body.proposals.slice(0, 10).map((p) => ({
        key: `kubi:${String(p.key).slice(0, 100)}`,
        dao: String(p.dao || "KUBI").slice(0, 50),
        title: String(p.title || "").slice(0, 200),
        body: String(p.body || "").slice(0, 4000),
      })).filter((p) => p.title);
    }
    const lines = [];
    await runAgent(proposals, (line) => {
      lines.push(line);
      console.log(line);
    });
    return { log: lines };
  },
};

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

async function readBody(req) {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw httpError(400, "Body must be JSON");
  }
}

// A network hiccup (e.g. a rate-limited public node) shouldn't take the whole API down
process.on("unhandledRejection", (e) => console.error("Ignored error:", e?.shortMessage || e?.message || e));

const server = http.createServer(async (req, res) => {
  // The websites run on other ports, so allow them to call us (CORS).
  // WEB_ORIGIN is a comma-separated list: our site (3000) and the club DAO site (3003).
  const allowed = (process.env.WEB_ORIGIN || "http://localhost:3000,http://localhost:3003").split(",").map((s) => s.trim());
  const origin = req.headers.origin;
  res.setHeader("Access-Control-Allow-Origin", allowed.includes(origin) ? origin : allowed[0]);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  if (req.method === "OPTIONS") return res.writeHead(204).end();

  const url = new URL(req.url, `http://localhost:${PORT}`);
  const route = routes[`${req.method} ${url.pathname}`];
  try {
    if (!route) throw httpError(404, `No route ${req.method} ${url.pathname}`);
    const body = req.method === "POST" ? await readBody(req) : {};
    const result = await route(url, body);
    res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(result, bigints));
  } catch (e) {
    const status = e.status || 500;
    if (status === 500) console.error(e);
    res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify({ error: e.shortMessage || e.message }));
  }
});

const bigints = (_k, v) => (typeof v === "bigint" ? v.toString() : v);

server.listen(PORT, () => {
  console.log(`AlignVote agent API on http://localhost:${PORT}  (network: ${networkName()})`);
});
