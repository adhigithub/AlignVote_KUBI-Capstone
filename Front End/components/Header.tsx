"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { targetChain } from "@/lib/chain";

const links = [
  { href: "/", label: "Proposals" },
  { href: "/queue", label: "Votes" },
  { href: "/rules", label: "My rules" },
  { href: "/delegates", label: "Delegates" },
];

export default function Header() {
  const path = usePathname();
  const { address, isConnected, chainId } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  const wrongNetwork = isConnected && chainId !== targetChain.id;

  return (
    <>
      <header className="bar">
        <Link href="/" className="brand">AlignVote</Link>
        <nav>
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={path === l.href ? "on" : ""}>{l.label}</Link>
          ))}
        </nav>
        {isConnected ? (
          <button className="btn ghost" onClick={() => disconnect()}>
            {address?.slice(0, 6)}…{address?.slice(-4)}
          </button>
        ) : (
          <button className="btn" disabled={isPending} onClick={() => connect({ connector: connectors[0] })}>
            Connect MetaMask
          </button>
        )}
      </header>
      {wrongNetwork && (
        <div className="notice warn">
          Your wallet is on the wrong network.{" "}
          <button className="link" onClick={() => switchChain({ chainId: targetChain.id })}>Switch to {targetChain.name}</button>
        </div>
      )}
    </>
  );
}
