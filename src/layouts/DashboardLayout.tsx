import { useEffect, useState, type CSSProperties } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Menu, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger, SheetDescription } from "@/components/ui/sheet";
import Sidebar from "@/components/Sidebar";
import { navItems } from "@/lib/navigation";
import ThemeToggle from "@/components/ThemeToggle";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const DashboardLayout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => { if (desktop.matches) setMobileOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);
  const current = navItems.find(item => item.path === location.pathname)?.label ?? "Workspace";
  const handleLogout = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      toast.success("Logged out successfully");
      setMobileOpen(false); navigate("/");
    } catch { toast.error("Sign out failed. Please try again."); }
  };
  return <div className="app-shell" style={{"--nav-width": collapsed ? "72px" : "240px"} as CSSProperties}>
    <div className="desktop-sidebar"><Sidebar collapsed={collapsed} onToggle={()=>setCollapsed(v=>!v)} onLogout={handleLogout}/></div>
    <div className="workspace">
      <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-3 border-b bg-card px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild><Button className="lg:hidden" variant="outline" size="icon" aria-label="Open navigation"><Menu/></Button></SheetTrigger>
            <SheetContent side="left" className="w-[min(290px,85vw)] p-0 border-0 bg-sidebar [&>button]:text-white lg:hidden">
              <SheetTitle className="sr-only">Workspace navigation</SheetTitle>
              <SheetDescription className="sr-only">Navigate to other TexIntel pages.</SheetDescription>
              <Sidebar onLogout={handleLogout} onNavigate={()=>setMobileOpen(false)}/>
            </SheetContent>
          </Sheet>
          <div className="flex min-w-0 items-center gap-2 text-sm"><span className="hidden text-muted-foreground sm:inline">Workspace</span><ChevronRight className="hidden h-4 w-4 text-muted-foreground sm:block"/><span className="truncate font-semibold">{current}</span></div>
        </div>
        <ThemeToggle collapsed/>
      </header>
      <main id="main-content" className="dashboard-content"><Outlet/></main>
    </div>
  </div>;
};
export default DashboardLayout;
