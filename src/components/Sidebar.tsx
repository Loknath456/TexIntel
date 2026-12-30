import { Link, NavLink } from "react-router-dom";
import { cn } from "@/lib/utils";
import Logo from "./Logo";
import { navItems } from "@/lib/navigation";
import { LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";



interface SidebarProps {
  onLogout: () => void;
  collapsed?: boolean;
  onToggle?: () => void;
  onNavigate?: () => void;
}
export default function Sidebar({ onLogout, collapsed = false, onToggle, onNavigate }: SidebarProps) {
  return <aside aria-label="Main navigation" className="flex h-full w-full min-w-0 flex-col bg-sidebar text-sidebar-foreground">
    <div className={cn("flex h-16 shrink-0 items-center border-b border-sidebar-border", collapsed ? "justify-center" : "px-5")}>
      <Link to="/" aria-label="TexIntel home" onClick={onNavigate}><Logo compact={collapsed} inverse /></Link>
    </div>
    <div className={cn("flex min-h-0 flex-1 flex-col overflow-y-auto py-5", collapsed ? "px-2" : "px-3")}>
      {!collapsed && <p className="mb-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/70">Workspace</p>}
      <nav className="space-y-1" aria-label="Workspace">
        {navItems.map(item => <NavLink key={item.path} to={item.path} onClick={onNavigate} title={collapsed ? item.label : undefined} aria-label={item.label}
          className={({isActive}) => cn("group flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors hover:bg-sidebar-accent hover:text-white", collapsed && "justify-center px-0", isActive && "bg-sidebar-accent text-white ring-1 ring-sidebar-border")}>
          <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true"/>{!collapsed && <span>{item.label}</span>}
        </NavLink>)}
      </nav>
    </div>
    <div className={cn("space-y-1 border-t border-sidebar-border p-3", collapsed && "p-2")}>
      {onToggle && <button type="button" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={onToggle} className={cn("flex min-h-11 w-full items-center gap-3 rounded-md px-3 font-medium hover:bg-sidebar-accent hover:text-white",collapsed && "justify-center px-0")}>
        {collapsed ? <PanelLeftOpen className="h-[18px] w-[18px]"/> : <><PanelLeftClose className="h-[18px] w-[18px]"/>Collapse sidebar</>}
      </button>}
      <button type="button" aria-label="Sign out" title="Sign out" onClick={onLogout} className={cn("flex min-h-11 w-full items-center gap-3 rounded-md px-3 font-medium hover:bg-sidebar-accent hover:text-white", collapsed && "justify-center px-0")}><LogOut className="h-[18px] w-[18px] shrink-0"/>{!collapsed && "Sign out"}</button>
    </div>
  </aside>
}
