"use client";
import { useState } from "react";
import { useConfig, useWriteContract } from "wagmi";
import { waitForTransactionReceipt } from "wagmi/actions";
import { useQuery } from "@tanstack/react-query";
import { alignVoteAbi } from "./chain";
import { getConfig } from "./api";

/** The agent's settings (contract address, agent address). Loaded once. */
export function useAgentConfig() {
  return useQuery({ queryKey: ["config"], queryFn: getConfig, staleTime: Infinity, retry: 1 });
}

type Fn = "setRulesHash" | "grantPermission" | "revokePermission" | "castVote" | "cancelVote";

/** Sends one AlignVote transaction from the user's wallet and waits until it's on-chain. */
export function useSend() {
  const wagmiConfig = useConfig();
  const { data: cfg } = useAgentConfig();
  const { mutateAsync } = useWriteContract();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(label: string, functionName: Fn, args: readonly unknown[] = []) {
    if (!cfg) throw new Error("Agent not reachable");
    setBusy(label);
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const hash = await mutateAsync({ address: cfg.alignVote, abi: alignVoteAbi, functionName, args } as any);
      const receipt = await waitForTransactionReceipt(wagmiConfig, { hash });
      if (receipt.status !== "success") throw new Error("Transaction failed");
      return hash;
    } catch (e) {
      const msg = (e as { shortMessage?: string; message?: string }).shortMessage ?? (e as Error).message;
      setError(msg.includes("User rejected") ? "You cancelled it in your wallet." : msg);
      throw e;
    } finally {
      setBusy(null);
    }
  }

  return { send, busy, error };
}
