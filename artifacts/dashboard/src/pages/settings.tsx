import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetSettings,
  getGetSettingsQueryKey,
  useUpdateSettings,
} from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { data: settings, isLoading } = useGetSettings({ query: { queryKey: getGetSettingsQueryKey() } });
  const update = useUpdateSettings({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetSettingsQueryKey() }),
    },
  });

  const [form, setForm] = useState({
    autoPublish: false,
    postingRequiresApproval: true,
    maxSourceAgeHours: 48,
    qualityCheckMinScore: 85,
    postingTimezone: "Europe/Kyiv",
    postingStartTime: "09:00",
    postingEndTime: "23:30",
    nightPauseEnabled: true,
    nightPauseStart: "00:00",
    nightPauseEnd: "08:30",
    minAutoPostsPerDay: 6,
    maxAutoPostsPerDay: 8,
    targetAutoPostsPerDay: 7,
    aiPrompt: "",
    openaiModel: "gpt-4o-mini",
  });

  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (settings) {
      setForm({
        autoPublish: settings.autoPublish,
        postingRequiresApproval: settings.postingRequiresApproval,
        maxSourceAgeHours: settings.maxSourceAgeHours,
        qualityCheckMinScore: settings.qualityCheckMinScore,
        postingTimezone: settings.postingTimezone,
        postingStartTime: settings.postingStartTime,
        postingEndTime: settings.postingEndTime,
        nightPauseEnabled: settings.nightPauseEnabled,
        nightPauseStart: settings.nightPauseStart,
        nightPauseEnd: settings.nightPauseEnd,
        minAutoPostsPerDay: settings.minAutoPostsPerDay,
        maxAutoPostsPerDay: settings.maxAutoPostsPerDay,
        targetAutoPostsPerDay: settings.targetAutoPostsPerDay,
        aiPrompt: settings.aiPrompt,
        openaiModel: settings.openaiModel,
      });
    }
  }, [settings]);

  const handleSave = () => {
    update.mutate({ data: form });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const set = (key: string, value: unknown) => setForm((f) => ({ ...f, [key]: value }));

  if (isLoading) {
    return (
      <Shell>
        <div className="space-y-6">
          <Skeleton className="h-8 w-48" />
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}><CardContent className="pt-4"><Skeleton className="h-32 w-full" /></CardContent></Card>
          ))}
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="space-y-6 max-w-3xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-mono font-bold text-foreground">Settings</h1>
            <p className="text-sm font-mono text-muted-foreground mt-1">Bot configuration and posting schedule</p>
          </div>
          <div className="flex items-center gap-3">
            {saved && <Badge className="font-mono text-xs bg-primary/20 text-primary border-primary/30">SAVED</Badge>}
            <Button className="font-mono" onClick={handleSave} disabled={update.isPending}>
              {update.isPending ? "SAVING..." : "SAVE CHANGES"}
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-mono uppercase tracking-wider text-muted-foreground">Publishing</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between py-2">
              <div>
                <p className="font-mono text-sm text-foreground">Auto-publish</p>
                <p className="font-mono text-xs text-muted-foreground">Automatically publish approved posts on schedule</p>
              </div>
              <Switch checked={form.autoPublish} onCheckedChange={(v) => set("autoPublish", v)} />
            </div>
            <div className="flex items-center justify-between py-2 border-t border-border">
              <div>
                <p className="font-mono text-sm text-foreground">Require approval</p>
                <p className="font-mono text-xs text-muted-foreground">Generated posts must be approved before publishing</p>
              </div>
              <Switch checked={form.postingRequiresApproval} onCheckedChange={(v) => set("postingRequiresApproval", v)} />
            </div>
            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-border">
              <div>
                <Label className="font-mono text-xs text-muted-foreground">MIN POSTS/DAY</Label>
                <Input
                  type="number"
                  className="font-mono mt-1"
                  value={form.minAutoPostsPerDay}
                  onChange={(e) => set("minAutoPostsPerDay", parseInt(e.target.value))}
                />
              </div>
              <div>
                <Label className="font-mono text-xs text-muted-foreground">MAX POSTS/DAY</Label>
                <Input
                  type="number"
                  className="font-mono mt-1"
                  value={form.maxAutoPostsPerDay}
                  onChange={(e) => set("maxAutoPostsPerDay", parseInt(e.target.value))}
                />
              </div>
              <div>
                <Label className="font-mono text-xs text-muted-foreground">TARGET POSTS/DAY</Label>
                <Input
                  type="number"
                  className="font-mono mt-1"
                  value={form.targetAutoPostsPerDay}
                  onChange={(e) => set("targetAutoPostsPerDay", parseInt(e.target.value))}
                />
              </div>
              <div>
                <Label className="font-mono text-xs text-muted-foreground">QUALITY THRESHOLD (0-100)</Label>
                <Input
                  type="number"
                  className="font-mono mt-1"
                  value={form.qualityCheckMinScore}
                  onChange={(e) => set("qualityCheckMinScore", parseInt(e.target.value))}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-mono uppercase tracking-wider text-muted-foreground">Schedule</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label className="font-mono text-xs text-muted-foreground">TIMEZONE</Label>
                <Input
                  className="font-mono mt-1"
                  value={form.postingTimezone}
                  onChange={(e) => set("postingTimezone", e.target.value)}
                />
              </div>
              <div>
                <Label className="font-mono text-xs text-muted-foreground">START TIME</Label>
                <Input
                  type="time"
                  className="font-mono mt-1"
                  value={form.postingStartTime}
                  onChange={(e) => set("postingStartTime", e.target.value)}
                />
              </div>
              <div>
                <Label className="font-mono text-xs text-muted-foreground">END TIME</Label>
                <Input
                  type="time"
                  className="font-mono mt-1"
                  value={form.postingEndTime}
                  onChange={(e) => set("postingEndTime", e.target.value)}
                />
              </div>
            </div>
            <div className="border-t border-border pt-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="font-mono text-sm text-foreground">Night pause</p>
                  <p className="font-mono text-xs text-muted-foreground">Pause posting during night hours</p>
                </div>
                <Switch checked={form.nightPauseEnabled} onCheckedChange={(v) => set("nightPauseEnabled", v)} />
              </div>
              {form.nightPauseEnabled && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="font-mono text-xs text-muted-foreground">PAUSE START</Label>
                    <Input
                      type="time"
                      className="font-mono mt-1"
                      value={form.nightPauseStart}
                      onChange={(e) => set("nightPauseStart", e.target.value)}
                    />
                  </div>
                  <div>
                    <Label className="font-mono text-xs text-muted-foreground">PAUSE END</Label>
                    <Input
                      type="time"
                      className="font-mono mt-1"
                      value={form.nightPauseEnd}
                      onChange={(e) => set("nightPauseEnd", e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-mono uppercase tracking-wider text-muted-foreground">Content Sources</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="font-mono text-xs text-muted-foreground">MAX SOURCE AGE (HOURS)</Label>
              <Input
                type="number"
                className="font-mono mt-1 max-w-xs"
                value={form.maxSourceAgeHours}
                onChange={(e) => set("maxSourceAgeHours", parseInt(e.target.value))}
              />
              <p className="font-mono text-xs text-muted-foreground mt-1">Only use source posts newer than this</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-mono uppercase tracking-wider text-muted-foreground">AI Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="font-mono text-xs text-muted-foreground">MODEL</Label>
              <Input
                className="font-mono mt-1 max-w-xs"
                value={form.openaiModel}
                onChange={(e) => set("openaiModel", e.target.value)}
              />
            </div>
            <div>
              <Label className="font-mono text-xs text-muted-foreground">WRITING PROMPT</Label>
              <Textarea
                className="font-mono mt-1 text-sm resize-none"
                rows={10}
                value={form.aiPrompt}
                onChange={(e) => set("aiPrompt", e.target.value)}
                placeholder="Describe how the AI should write posts for your channel..."
              />
              <p className="font-mono text-xs text-muted-foreground mt-1">
                This prompt defines your channel's voice and writing style
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </Shell>
  );
}
