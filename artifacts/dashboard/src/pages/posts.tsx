import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListPosts,
  getListPostsQueryKey,
  useGetPostStats,
  getGetPostStatsQueryKey,
  useApprovePost,
  useRejectPost,
  usePublishPost,
  useDeletePost,
} from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDistanceToNow } from "date-fns";

type PostStatus = "pending" | "approved" | "published" | "rejected";

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
    approved: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    published: "bg-primary/20 text-primary border-primary/30",
    rejected: "bg-destructive/20 text-destructive border-destructive/30",
  };
  return (
    <Badge className={`font-mono text-xs ${map[status] ?? ""}`}>{status.toUpperCase()}</Badge>
  );
}

function QualityBadge({ score }: { score: number }) {
  const color = score >= 90 ? "text-primary" : score >= 80 ? "text-yellow-400" : "text-destructive";
  return <span className={`font-mono text-xs font-bold ${color}`}>{score}</span>;
}

export default function PostsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<PostStatus | "all">("pending");
  const [editPost, setEditPost] = useState<{ id: number; text: string } | null>(null);
  const [editedText, setEditedText] = useState("");

  const statusParam = tab === "all" ? undefined : tab;
  const { data, isLoading } = useListPosts(
    { status: statusParam, limit: 100 },
    { query: { queryKey: getListPostsQueryKey({ status: statusParam, limit: 100 }) } }
  );
  const { data: stats } = useGetPostStats({ query: { queryKey: getGetPostStatsQueryKey() } });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListPostsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetPostStatsQueryKey() });
  };

  const approve = useApprovePost({ mutation: { onSuccess: invalidate } });
  const reject = useRejectPost({ mutation: { onSuccess: invalidate } });
  const publish = usePublishPost({ mutation: { onSuccess: invalidate } });
  const deletePost = useDeletePost({ mutation: { onSuccess: invalidate } });

  const openEdit = (id: number, text: string) => {
    setEditPost({ id, text });
    setEditedText(text);
  };

  const confirmApprove = () => {
    if (!editPost) return;
    approve.mutate({ id: editPost.id, data: { editedText: editedText !== editPost.text ? editedText : undefined } });
    setEditPost(null);
  };

  const tabCounts: Record<string, number> = {
    pending: stats?.pending ?? 0,
    approved: stats?.approved ?? 0,
    published: stats?.published ?? 0,
    rejected: stats?.rejected ?? 0,
  };

  return (
    <Shell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-mono font-bold text-foreground">Post Queue</h1>
          <p className="text-sm font-mono text-muted-foreground mt-1">Review and manage generated posts</p>
        </div>

        <Tabs value={tab} onValueChange={(v) => setTab(v as PostStatus | "all")}>
          <TabsList className="font-mono">
            <TabsTrigger value="pending">PENDING ({tabCounts.pending})</TabsTrigger>
            <TabsTrigger value="approved">APPROVED ({tabCounts.approved})</TabsTrigger>
            <TabsTrigger value="published">PUBLISHED ({tabCounts.published})</TabsTrigger>
            <TabsTrigger value="rejected">REJECTED ({tabCounts.rejected})</TabsTrigger>
          </TabsList>
        </Tabs>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i}><CardContent className="pt-4"><Skeleton className="h-32 w-full" /></CardContent></Card>
            ))}
          </div>
        ) : !data?.posts?.length ? (
          <Card>
            <CardContent className="pt-8 pb-8 text-center">
              <p className="text-sm font-mono text-muted-foreground">No {tab === "all" ? "" : tab} posts</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {data.posts.map((post) => (
              <Card key={post.id} className="transition-all hover:border-border/80">
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <StatusBadge status={post.status} />
                        <span className="text-xs font-mono text-muted-foreground">
                          QUALITY: <QualityBadge score={post.qualityScore} />
                        </span>
                        {post.sourceChannel && (
                          <span className="text-xs font-mono text-muted-foreground truncate">
                            FROM: {post.sourceChannel}
                          </span>
                        )}
                        <span className="text-xs font-mono text-muted-foreground ml-auto">
                          {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}
                        </span>
                      </div>
                      <p className="text-sm text-foreground whitespace-pre-wrap font-mono leading-relaxed">
                        {post.editedText ?? post.generatedText}
                      </p>
                      {post.sourceText && (
                        <div className="mt-3 p-3 bg-muted/30 rounded border-l-2 border-muted-foreground/30">
                          <p className="text-xs font-mono text-muted-foreground mb-1">SOURCE</p>
                          <p className="text-xs text-muted-foreground line-clamp-3">{post.sourceText}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2 mt-4 pt-3 border-t border-border">
                    {post.status === "pending" && (
                      <>
                        <Button
                          size="sm"
                          className="font-mono"
                          onClick={() => openEdit(post.id, post.editedText ?? post.generatedText)}
                        >
                          APPROVE
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="font-mono border-destructive/50 text-destructive hover:bg-destructive/10"
                          onClick={() => reject.mutate({ id: post.id })}
                          disabled={reject.isPending}
                        >
                          REJECT
                        </Button>
                      </>
                    )}
                    {post.status === "approved" && (
                      <Button
                        size="sm"
                        className="font-mono"
                        onClick={() => publish.mutate({ id: post.id })}
                        disabled={publish.isPending}
                      >
                        PUBLISH NOW
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="font-mono ml-auto text-muted-foreground hover:text-destructive"
                      onClick={() => deletePost.mutate({ id: post.id })}
                      disabled={deletePost.isPending}
                    >
                      DELETE
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!editPost} onOpenChange={(open) => !open && setEditPost(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-mono">Review Post</DialogTitle>
          </DialogHeader>
          <Textarea
            value={editedText}
            onChange={(e) => setEditedText(e.target.value)}
            rows={10}
            className="font-mono text-sm resize-none"
          />
          <DialogFooter className="gap-2">
            <Button variant="outline" className="font-mono" onClick={() => setEditPost(null)}>
              CANCEL
            </Button>
            <Button className="font-mono" onClick={confirmApprove} disabled={approve.isPending}>
              {approve.isPending ? "APPROVING..." : "APPROVE"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}
