import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListSources,
  getListSourcesQueryKey,
  useCreateSource,
  useUpdateSource,
  useDeleteSource,
  useCheckSource,
} from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";

export default function SourcesPage() {
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [channelUsername, setChannelUsername] = useState("");
  const [displayName, setDisplayName] = useState("");

  const { data: sources, isLoading } = useListSources({ query: { queryKey: getListSourcesQueryKey() } });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getListSourcesQueryKey() });

  const create = useCreateSource({
    mutation: {
      onSuccess: () => {
        invalidate();
        setAddOpen(false);
        setChannelUsername("");
        setDisplayName("");
      },
    },
  });
  const update = useUpdateSource({ mutation: { onSuccess: invalidate } });
  const remove = useDeleteSource({ mutation: { onSuccess: invalidate } });
  const check = useCheckSource({ mutation: { onSuccess: invalidate } });

  const handleAdd = () => {
    if (!channelUsername.trim() || !displayName.trim()) return;
    create.mutate({ data: { channelUsername: channelUsername.trim(), displayName: displayName.trim(), enabled: true } });
  };

  const toggleEnabled = (id: number, enabled: boolean) => {
    update.mutate({ id, data: { enabled } });
  };

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-mono font-bold text-foreground">Sources</h1>
            <p className="text-sm font-mono text-muted-foreground mt-1">Telegram channels to monitor for content</p>
          </div>
          <Button className="font-mono" onClick={() => setAddOpen(true)}>
            ADD SOURCE
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i}><CardContent className="pt-4"><Skeleton className="h-16 w-full" /></CardContent></Card>
            ))}
          </div>
        ) : !sources?.length ? (
          <Card>
            <CardContent className="pt-8 pb-8 text-center">
              <p className="text-sm font-mono text-muted-foreground">No sources configured</p>
              <p className="text-xs font-mono text-muted-foreground mt-1">Add a Telegram channel to start monitoring</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {sources.map((source) => (
              <Card key={source.id}>
                <CardContent className="pt-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <Switch
                        checked={source.enabled}
                        onCheckedChange={(checked) => toggleEnabled(source.id, checked)}
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-mono font-semibold text-foreground">{source.displayName}</p>
                          {!source.enabled && (
                            <Badge variant="outline" className="font-mono text-xs text-muted-foreground">DISABLED</Badge>
                          )}
                        </div>
                        <p className="text-xs font-mono text-muted-foreground">@{source.channelUsername}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <p className="text-xs font-mono text-muted-foreground">CONTRIBUTED</p>
                        <p className="text-sm font-mono font-bold text-primary">{source.postsContributed}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-mono text-muted-foreground">LAST CHECK</p>
                        <p className="text-xs font-mono text-foreground">
                          {source.lastCheckedAt
                            ? formatDistanceToNow(new Date(source.lastCheckedAt), { addSuffix: true })
                            : "NEVER"}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="font-mono"
                          onClick={() => check.mutate({ id: source.id })}
                          disabled={check.isPending}
                        >
                          CHECK
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="font-mono text-destructive hover:bg-destructive/10"
                          onClick={() => remove.mutate({ id: source.id })}
                          disabled={remove.isPending}
                        >
                          REMOVE
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-mono">Add Source Channel</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="font-mono text-xs text-muted-foreground">CHANNEL USERNAME</Label>
              <Input
                className="font-mono mt-1"
                placeholder="example_channel"
                value={channelUsername}
                onChange={(e) => setChannelUsername(e.target.value.replace(/^@/, ""))}
              />
              <p className="text-xs font-mono text-muted-foreground mt-1">Without the @ symbol</p>
            </div>
            <div>
              <Label className="font-mono text-xs text-muted-foreground">DISPLAY NAME</Label>
              <Input
                className="font-mono mt-1"
                placeholder="Example Channel"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="font-mono" onClick={() => setAddOpen(false)}>CANCEL</Button>
            <Button
              className="font-mono"
              onClick={handleAdd}
              disabled={create.isPending || !channelUsername.trim() || !displayName.trim()}
            >
              {create.isPending ? "ADDING..." : "ADD"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}
