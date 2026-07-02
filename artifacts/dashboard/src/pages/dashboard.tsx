import { useQueryClient } from "@tanstack/react-query";
import {
  useGetBotStatus,
  getGetBotStatusQueryKey,
  useGetPostStats,
  getGetPostStatsQueryKey,
  useListLogs,
  getListLogsQueryKey,
  useStartBot,
  useStopBot,
  useTriggerFetch,
  useTriggerGenerate,
} from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { format, formatDistanceToNow } from "date-fns";

function StatCard({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-1">{label}</p>
        <p className="text-3xl font-mono font-bold text-foreground">{value}</p>
        {sub && <p className="text-xs text-muted-foreground mt-1 font-mono">{sub}</p>}
      </CardContent>
    </Card>
  );
}

function LevelBadge({ level }: { level: string }) {
  if (level === "error") return <Badge variant="destructive" className="font-mono text-xs">ERR</Badge>;
  if (level === "warn") return <Badge className="font-mono text-xs bg-yellow-500/20 text-yellow-400 border-yellow-500/30">WARN</Badge>;
  return <Badge variant="outline" className="font-mono text-xs text-primary border-primary/30">INFO</Badge>;
}

export default function DashboardPage() {
  const queryClient = useQueryClient();

  const { data: status, isLoading: statusLoading } = useGetBotStatus({
    query: { refetchInterval: 30000, queryKey: getGetBotStatusQueryKey() },
  });
  const { data: stats, isLoading: statsLoading } = useGetPostStats({
    query: { refetchInterval: 30000, queryKey: getGetPostStatsQueryKey() },
  });
  const { data: logs } = useListLogs(
    { limit: 20 },
    { query: { refetchInterval: 30000, queryKey: getListLogsQueryKey({ limit: 20 }) } }
  );

  const startBot = useStartBot({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetBotStatusQueryKey() }),
    },
  });
  const stopBot = useStopBot({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetBotStatusQueryKey() }),
    },
  });
  const triggerFetch = useTriggerFetch({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetBotStatusQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetPostStatsQueryKey() });
      },
    },
  });
  const triggerGenerate = useTriggerGenerate({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetPostStatsQueryKey() }),
    },
  });

  const postsProgress = status && stats
    ? Math.min(100, Math.round((stats.todayPublished / status.postsTarget) * 100))
    : 0;

  return (
    <Shell>
      <div className="space-y-8">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-mono font-bold text-foreground">
              {statusLoading ? <Skeleton className="h-8 w-40" /> : (status?.channelName || "OP-CENTER")}
            </h1>
            <div className="flex items-center gap-3 mt-2">
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${status?.schedulerActive ? "bg-primary animate-pulse" : "bg-muted-foreground"}`} />
                <span className="text-xs font-mono text-muted-foreground uppercase">
                  {status?.schedulerActive ? "SCHEDULER ACTIVE" : "SCHEDULER IDLE"}
                </span>
              </div>
              {status?.nightPauseActive && (
                <Badge className="font-mono text-xs bg-indigo-500/20 text-indigo-400 border-indigo-500/30">NIGHT PAUSE</Badge>
              )}
              {status?.autoPublish === false && (
                <Badge variant="outline" className="font-mono text-xs border-yellow-500/30 text-yellow-400">AUTO-PUBLISH OFF</Badge>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="font-mono"
              onClick={() => triggerFetch.mutate(undefined)}
              disabled={triggerFetch.isPending}
            >
              {triggerFetch.isPending ? "FETCHING..." : "FETCH"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="font-mono"
              onClick={() => triggerGenerate.mutate(undefined)}
              disabled={triggerGenerate.isPending}
            >
              {triggerGenerate.isPending ? "GENERATING..." : "GENERATE"}
            </Button>
            {status?.schedulerActive ? (
              <Button
                variant="outline"
                size="sm"
                className="font-mono border-destructive/50 text-destructive hover:bg-destructive/10"
                onClick={() => stopBot.mutate(undefined)}
                disabled={stopBot.isPending}
              >
                STOP
              </Button>
            ) : (
              <Button
                size="sm"
                className="font-mono"
                onClick={() => startBot.mutate(undefined)}
                disabled={startBot.isPending}
              >
                START
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statsLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Card key={i}><CardContent className="pt-6"><Skeleton className="h-16 w-full" /></CardContent></Card>
            ))
          ) : (
            <>
              <StatCard label="Published Today" value={stats?.todayPublished ?? 0} sub={`of ${status?.postsTarget ?? 7} target`} />
              <StatCard label="Pending Approval" value={stats?.pending ?? 0} sub="awaiting review" />
              <StatCard label="Published Total" value={stats?.published ?? 0} sub="all time" />
              <StatCard label="Rejected" value={stats?.rejected ?? 0} sub="all time" />
            </>
          )}
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-mono uppercase tracking-wider text-muted-foreground">
              Daily Progress — {stats?.todayPublished ?? 0} / {status?.postsTarget ?? 7}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-500"
                style={{ width: `${postsProgress}%` }}
              />
            </div>
            <div className="flex justify-between mt-2 text-xs font-mono text-muted-foreground">
              <span>MIN {status?.postsTarget ? Math.floor(status.postsTarget * 0.85) : 6}</span>
              <span>{postsProgress}%</span>
              <span>MAX {status?.postsTarget ? Math.ceil(status.postsTarget * 1.15) : 8}</span>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-mono uppercase tracking-wider text-muted-foreground">System Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                { label: "CHANNEL", value: status?.channelId || "NOT SET" },
                { label: "AUTO PUBLISH", value: status?.autoPublish ? "ON" : "OFF" },
                { label: "LAST FETCH", value: status?.lastFetchAt ? formatDistanceToNow(new Date(status.lastFetchAt), { addSuffix: true }) : "NEVER" },
                { label: "LAST PUBLISH", value: status?.lastPublishedAt ? formatDistanceToNow(new Date(status.lastPublishedAt), { addSuffix: true }) : "NEVER" },
              ].map((row) => (
                <div key={row.label} className="flex justify-between items-center py-1 border-b border-border last:border-0">
                  <span className="text-xs font-mono text-muted-foreground">{row.label}</span>
                  <span className="text-xs font-mono text-foreground">{row.value}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-mono uppercase tracking-wider text-muted-foreground">Activity Log</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-64 overflow-y-auto">
              {!logs || logs.length === 0 ? (
                <p className="text-xs font-mono text-muted-foreground">No activity yet</p>
              ) : (
                logs.slice(0, 10).map((entry) => (
                  <div key={entry.id} className="flex items-start gap-2">
                    <LevelBadge level={entry.level} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-mono text-foreground truncate">{entry.message}</p>
                      <p className="text-xs font-mono text-muted-foreground">{format(new Date(entry.createdAt), "HH:mm:ss")}</p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </Shell>
  );
}
