import type { Metadata } from "next";
import { Archive } from "@/components/Archive";

export const metadata: Metadata = {
  title: "Archive · Rugdle",
  description: "Practice on every past Rugdle.",
};

export default function ArchivePage() {
  return (
    <>
      <section className="hero">
        <h1>Past Rugdles</h1>
        <p className="muted">Practice on earlier days. These don&apos;t count toward your streak.</p>
      </section>
      <Archive />
    </>
  );
}
