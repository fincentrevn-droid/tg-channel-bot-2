import { useState } from "react";
import {
  useListLogs,
  getListLogsQueryKey,
} from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";

type LogLevel = "info" | "warn" | "error";

function LevelBadge({ level }: { level: string }) {
  if (level === "error")
    return <Badge variant="destructive" className="font-mono text-xs w-12 justify-center">ERR</Badge>;
  if (level === "warn")
    return <Badge className="font-mono text-xs w-12 justify-center bg-yellow-500/20 text-yellow-400 border-yellow-500/30">WARN</Badge>;
  return <Badge variant="outline" className="font-mono text-xs w-12 justify-center text-primary border-primary/30">INFO</Badge>;
}

export default function LogsPage() {
  const [level, setLevel] = useState<LogLevel | "all">("all");

  const levelParam = level === "all" ? undefined : level;
  const { data: logs, isLoading } = useListLogs(
    { level: levelParam, limit: 200 },
    {
      query: {
        refetchInterval: 15000,
        queryKey: getListLogsQueryKey({ level: levelParam, limit: 200 }),
      },
    }
  );

  return (
    <Shell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-mono font-bold text-foreground">Activity Log</h1>
          <p className="text-sm font-mono text-muted-foreground mt-1">System events and bot activity</p>
        </div>

        <Tabs value={level} onValueChange={(v) => setLevel(v as LogLevel | "all")}>
          <TabsList className="font-mono">
            <TabsTrigger value="all">ALL</TabsTrigger>
            <TabsTrigger value="info">INFO</TabsTrigger>
            <TabsTrigger value="warn">WARN</TabsTrigger>
            <TabsTrigger value="error">ERROR</TabsTrigger>
          </TabsList>
        </Tabs>

        <Card>
          <CardContent className="pt-4">
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 10 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))}
              </div>
            ) : !logs?.length ? (
              <div className="py-12 text-center">
                <p className="text-sm font-mono text-muted-foreground">No log entries</p>
              </div>
            ) : (
              <div className="space-y-1 font-mono">
                {logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start gap-3 py-2 border-b border-border/50 last:border-0 hover:bg-muted/20 transition-colors rounded px-2"
                  >
                    <span className="text-xs text-muted-foreground whitespace-nowrap mt-0.5 min-w-[80px]">
                      {format(new Date(entry.createdAt), "HH:mm:ss")}
                    </span>
                    <LevelBadge level={entry.level} />
                    <span className="text-sm text-foreground flex-1">{entry.message}</span>
                    {entry.meta && (
                      <span className="text-xs text-muted-foreground truncate max-w-xs">{entry.meta}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Shell>
  );
}
