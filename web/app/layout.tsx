import type { ReactNode } from "react";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/outfit";
import "./globals.css";

export const metadata = {
  title: "PrompTrial · Prompt Battle Arena",
  description: "Compare two prompts on one task with an independent AI judge.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
