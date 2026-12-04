// Pulls real DAO proposals from Snapshot's public API (no key needed).
const SNAPSHOT_URL = "https://hub.snapshot.org/graphql";

async function query(gql, variables) {
  const res = await fetch(SNAPSHOT_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: gql, variables }),
  });
  if (!res.ok) throw new Error(`Snapshot error ${res.status}`);
  const json = await res.json();
  if (json.errors) throw new Error(`Snapshot error: ${json.errors[0].message}`);
  return json.data;
}

const FIELDS = "id title body choices state end space { id name }";

/** Latest proposals from a DAO, e.g. "uniswapgovernance.eth" or "aavedao.eth". */
export async function getProposals(space, count = 5) {
  const data = await query(
    `query ($space: String!, $count: Int!) {
       proposals(first: $count, where: { space: $space }, orderBy: "created", orderDirection: desc) { ${FIELDS} }
     }`,
    { space, count }
  );
  return data.proposals;
}

/** One proposal by its Snapshot id. */
export async function getProposal(id) {
  const data = await query(`query ($id: String!) { proposal(id: $id) { ${FIELDS} } }`, { id });
  if (!data.proposal) throw new Error(`No proposal with id ${id}`);
  return data.proposal;
}
