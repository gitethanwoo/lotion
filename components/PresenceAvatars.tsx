"use client";

import { useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface Viewer {
  id: Id<"users">;
  name: string;
  image?: string;
  lastSeen: number;
  isCurrentUser: boolean;
}

interface PresenceAvatarsProps {
  documentId: Id<"documents">;
}

const HEARTBEAT_INTERVAL = 30_000; // 30 seconds

export function PresenceAvatars({ documentId }: PresenceAvatarsProps) {
  const viewers = useQuery(api.presence.getViewers, { documentId }) as Viewer[] | undefined;
  const heartbeat = useMutation(api.presence.heartbeat);
  const leave = useMutation(api.presence.leave);

  // Send heartbeat on mount and interval
  useEffect(() => {
    // Initial heartbeat
    heartbeat({ documentId });

    // Periodic heartbeat
    const interval = setInterval(() => {
      heartbeat({ documentId });
    }, HEARTBEAT_INTERVAL);

    // Cleanup on unmount
    return () => {
      clearInterval(interval);
      leave({ documentId });
    };
  }, [documentId, heartbeat, leave]);

  if (!viewers || viewers.length === 0) {
    return null;
  }

  // Only show other viewers (not current user)
  const otherViewers = viewers.filter((v: Viewer) => !v.isCurrentUser);

  if (otherViewers.length === 0) {
    return null;
  }

  return (
    <TooltipProvider>
      <div className="flex -space-x-2">
        {otherViewers.slice(0, 5).map((viewer) => (
          <Tooltip key={viewer.id}>
            <TooltipTrigger asChild>
              <Avatar className="h-8 w-8 border-2 border-background">
                {viewer.image && (
                  <AvatarImage src={viewer.image} alt={viewer.name} />
                )}
                <AvatarFallback className="text-xs">
                  {getInitials(viewer.name)}
                </AvatarFallback>
              </Avatar>
            </TooltipTrigger>
            <TooltipContent>
              <p>{viewer.name}</p>
            </TooltipContent>
          </Tooltip>
        ))}
        {otherViewers.length > 5 && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Avatar className="h-8 w-8 border-2 border-background">
                <AvatarFallback className="text-xs bg-muted">
                  +{otherViewers.length - 5}
                </AvatarFallback>
              </Avatar>
            </TooltipTrigger>
            <TooltipContent>
              <p>{otherViewers.length - 5} more viewers</p>
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </TooltipProvider>
  );
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}
