"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, ChevronDown, FileText, Folder } from "lucide-react";
import { cn } from "@/lib/utils";
import { Id } from "@/convex/_generated/dataModel";

interface Document {
  _id: Id<"documents">;
  path: string;
}

interface FileTreeProps {
  documents: Document[];
  repoId: string;
}

interface TreeNode {
  name: string;
  path: string;
  isFile: boolean;
  documentId?: Id<"documents">;
  children: TreeNode[];
}

function buildTree(documents: Document[]): TreeNode[] {
  const root: TreeNode[] = [];

  for (const doc of documents) {
    const parts = doc.path.split("/").filter(Boolean);
    let currentLevel = root;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const isFile = i === parts.length - 1;
      const pathUpToHere = "/" + parts.slice(0, i + 1).join("/");

      let existing = currentLevel.find((n) => n.name === part);

      if (!existing) {
        existing = {
          name: part,
          path: pathUpToHere,
          isFile,
          documentId: isFile ? doc._id : undefined,
          children: [],
        };
        currentLevel.push(existing);
      }

      if (!isFile) {
        currentLevel = existing.children;
      }
    }
  }

  // Sort: folders first, then alphabetically
  const sortNodes = (nodes: TreeNode[]): TreeNode[] => {
    return nodes
      .map((n) => ({ ...n, children: sortNodes(n.children) }))
      .sort((a, b) => {
        if (a.isFile !== b.isFile) return a.isFile ? 1 : -1;
        return a.name.localeCompare(b.name);
      });
  };

  return sortNodes(root);
}

function TreeItem({
  node,
  repoId,
  depth = 0,
}: {
  node: TreeNode;
  repoId: string;
  depth?: number;
}) {
  const [expanded, setExpanded] = useState(true);
  const pathname = usePathname();

  const isActive = pathname === `/${repoId}${node.path}`;

  if (node.isFile) {
    return (
      <Link
        href={`/${repoId}${node.path}`}
        className={cn(
          "flex items-center gap-2 px-2 py-1.5 text-sm rounded-md hover:bg-accent",
          isActive && "bg-accent text-accent-foreground font-medium"
        )}
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
      >
        <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="truncate">{node.name.replace(/\.md$/, "")}</span>
      </Link>
    );
  }

  return (
    <div>
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 px-2 py-1.5 text-sm rounded-md hover:bg-accent w-full text-left"
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
      >
        {expanded ? (
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        )}
        <Folder className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="truncate">{node.name}</span>
      </button>
      {expanded && node.children.length > 0 && (
        <div>
          {node.children.map((child) => (
            <TreeItem
              key={child.path}
              node={child}
              repoId={repoId}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function FileTree({ documents, repoId }: FileTreeProps) {
  const tree = useMemo(() => buildTree(documents), [documents]);

  if (documents.length === 0) {
    return (
      <div className="px-4 py-8 text-center text-sm text-muted-foreground">
        No markdown files found
      </div>
    );
  }

  return (
    <div className="py-2">
      {tree.map((node) => (
        <TreeItem key={node.path} node={node} repoId={repoId} />
      ))}
    </div>
  );
}
