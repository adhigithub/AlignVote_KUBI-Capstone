import type { Delegate } from "./types";

// Demo data: delegate promises are not built yet.
export const delegates: Delegate[] = [
  { address: "0x9A1c…41e7", name: "mara.eth", kept: 41, broken: 0,
    promises: ["Vote NO on marketing spend over $500k", "Vote YES on security audits"] },
  { address: "0x3Fd2…b08a", name: "kestrel", kept: 17, broken: 3,
    promises: ["Vote NO on any treasury transfer without a milestone plan"] },
];
