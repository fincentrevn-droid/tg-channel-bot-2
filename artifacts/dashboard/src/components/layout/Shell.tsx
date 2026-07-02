import { Link, useLocation } from "wouter";
import { Activity, LayoutDashboard, List, Settings, Radio } from "lucide-react";
import { useGetBotStatus, getGetBotStatusQueryKey } from "@workspace/api-client-react";

export function Sidebar() {
  const [location] = useLocation();
  const { data: status } = useGetBotStatus({ query: { refetchInterval: 30000, queryKey: getGetBotStatusQueryKey() } });

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/posts", label: "Queue", icon: List },
    { href: "/sources", label: "Sources", icon: Radio },
    { href: "/logs", label: "Logs", icon: Activity },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="w-64 border-r border-border bg-sidebar h-screen flex flex-col fixed left-0 top-0">
      <div className="p-4 border-b border-border">
        <h1 className="font-mono text-xl font-bold tracking-tight text-primary flex items-center gap-2">
          <span>{status?.channelName || "OP-CENTER"}</span>
        </h1>
        <div className="flex items-center gap-2 mt-2">
          <div className={`w-2 h-2 rounded-full ${status?.running ? 'bg-primary' : 'bg-muted-foreground'}`} />
          <span className="text-xs font-mono text-muted-foreground uppercase">
            {status?.running ? 'SYSTEM ONLINE' : 'SYSTEM OFFLINE'}
          </span>
        </div>
      </div>
      
      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = location === item.href;
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href}>
              <div
                className={`flex items-center gap-3 px-3 py-2 rounded-md font-mono text-sm transition-colors cursor-pointer ${
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
                data-testid={`nav-${item.label.toLowerCase()}`}
              >
                <Icon size={16} />
                {item.label}
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-border">
        <div className="text-xs font-mono text-muted-foreground space-y-1">
          <div className="flex justify-between">
            <span>SCHEDULER</span>
            <span className={status?.schedulerActive ? "text-primary" : "text-muted-foreground"}>
              {status?.schedulerActive ? "ON" : "OFF"}
            </span>
          </div>
          <div className="flex justify-between">
            <span>NIGHT PAUSE</span>
            <span className={status?.nightPauseActive ? "text-accent-foreground" : "text-muted-foreground"}>
              {status?.nightPauseActive ? "ACTIVE" : "INACTIVE"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground flex">
      <Sidebar />
      <main className="flex-1 ml-64 p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}