import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Home } from "lucide-react";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";
export default function NotFound(){
 const navigate=useNavigate();
 return <div className="min-h-screen"><header className="flex min-h-16 items-center justify-between gap-3 border-b bg-card px-4 sm:px-8"><Link to="/"><Logo/></Link><ThemeToggle collapsed/></header>
   <main className="mx-auto flex max-w-lg flex-col items-center px-4 py-16 text-center sm:py-24">
    <p className="text-6xl font-semibold tabular-nums text-primary">404</p><h1 className="mt-4 text-2xl font-semibold">Page not found</h1><p className="mt-3 text-muted-foreground">The page may have been moved or the address may be incorrect.</p>
    <div className="mt-7 flex w-full flex-col gap-3 min-[420px]:w-auto min-[420px]:flex-row"><Button variant="outline" onClick={()=>navigate(-1)}><ArrowLeft/>Go back</Button><Button asChild><Link to="/"><Home/>Home</Link></Button></div>
   </main></div>
}
