import "./globals.css";
import Providers from "./providers";
import Header from "@/components/Header";

export const metadata = { title: "AlignVote", description: "An AI that votes the way you would, and proves it." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <Header />
          <main>{children}</main>
        </Providers>
      </body>
    </html>
  );
}
