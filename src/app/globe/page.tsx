import type { Metadata } from "next";
import GlobeDemo from "@/components/globe-demo";

export const metadata: Metadata = { title: "Globe demo", robots: { index: false } };

export default function GlobePage() {
  return <main className="tw"><GlobeDemo/></main>;
}
