// The agent's API for the website.   npm run server   →   http://localhost:4001
//
//   GET  /api/config              chain, contract address, agent address
//   GET  /api/proposals           proposals the agent has read (with each AI's reading)
//   GET  /api/decisions?user=0x   the agent's decision on each proposal for this user
//   GET  /api/votes?user=0x       this user's votes on-chain (by the agent or by themselves)
//   GET  /api/rules?user=0x       this user's saved rules + on-chain status
//   POST /api/rules               { user, rules } → saves rules, returns the fingerprint to seal on-chain
//   POST /api/run                 { space?: "uniswapgovernance.eth", examples?: true, count?: 1 } → agent reads + votes
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { ethers } from "ethers";
import { wallet, alignVote, networkName, networkFile, rpcUrl, txLink, ROOT, STATUS } from "./chain.js";
import { TOPICS } from "./topics.js";
import { rulesHash, newSalt, toWeights } from "./zk.js";
import { getProposals } from "./snapshot.js";
import { runAgent } from "./pipeline.js";
import * as store from "./store.js";

if (fs.existsSync(path.join(ROOT, ".env"))) process.loadEnvFile(path.join(ROOT, ".env"));
const PORT = Number(process.env.PORT || 4001);
const CHAIN_IDS = { local: 31337, baseSepolia: 84532 };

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
    store.load().proposals.map(({ key, ...p }) => ({ ...p, txLink: txLink(p.txHash) })).reverse(),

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

  "POST /api/run": async (_url, body) => {
    const count = Math.min(Number(body.count || 1), 5);
    let proposals = [];
    if (body.examples) {
      const dir = path.join(ROOT, "examples");
      proposals = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
    } else if (body.space) {
      proposals = await getProposals(String(body.space), count);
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

const server = http.createServer(async (req, res) => {
  // The website runs on another port, so allow it to call us (CORS)
  res.setHeader("Access-Control-Allow-Origin", process.env.WEB_ORIGIN || "http://localhost:3000");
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
