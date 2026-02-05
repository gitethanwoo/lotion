"use client";

import { use } from "react";
import { Sidebar } from "@/components/Sidebar";
import { Id } from "@/convex/_generated/dataModel";

export default function RepoLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ repoId: string }>;
}) {
  const { repoId } = use(params);

  return (
    <div className="flex h-screen">
      <Sidebar repoId={repoId as Id<"repos">} />
      <main className="flex-1 overflow-hidden">{children}</main>
    </div>
  );
}
