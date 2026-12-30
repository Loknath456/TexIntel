import { Link } from "react-router-dom";
import { ArrowRight, ChartLine, ChartNoAxesCombined, Database, Newspaper } from "lucide-react";
import { Button } from "@/components/ui/button";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";

const features = [
 { icon: ChartLine, title:"Market overview", description:"Monitor material prices and changes from uploaded historical datasets." },
 { icon: ChartNoAxesCombined, title:"Price outlook", description:"Explore trend-based estimates across short and medium-term horizons." },
 { icon: Database, title:"Data management", description:"Manage price and news datasets in one structured workspace." },
 { icon: Newspaper, title:"Market news", description:"Browse and filter industry updates by topic." },
];
export default function Index(){
 return <div className="min-h-screen bg-background">
  <header className="border-b bg-card">
   <div className="mx-auto flex min-h-[70px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-8">
    <Link to="/" aria-label="TexIntel home"><Logo/></Link>
    <nav className="flex items-center gap-2 sm:gap-4" aria-label="Main navigation">
      <a href="#capabilities" className="hidden sm:inline text-sm font-medium text-muted-foreground hover:text-foreground">Capabilities</a>
      <ThemeToggle collapsed/>
      <Button asChild variant="outline"><Link to="/auth">Sign in</Link></Button>
    </nav>
   </div>
  </header>
  <main>
   <section className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-9 sm:px-8 sm:py-14 lg:grid-cols-[1fr_1fr] lg:gap-12 lg:py-20">
    <div className="min-w-0">
      <p className="mb-5 border-l-2 border-primary pl-3 text-sm font-semibold text-primary">Textile market intelligence</p>
      <h1 className="max-w-[620px] text-[clamp(2.1rem,5.5vw,3.75rem)] font-semibold leading-[1.12] tracking-[-0.045em]">Understand the market.<br className="hidden sm:block"/> <span className="text-primary">Plan with clarity.</span></h1>
      <p className="mt-5 max-w-lg text-base leading-7 text-muted-foreground sm:text-lg">Track textile material prices, investigate historical trends and explore market forecasts in one analytical workspace.</p>
      <div className="mt-7 flex flex-col gap-3 min-[420px]:flex-row">
       <Button asChild size="lg"><Link to="/auth" className="gap-2">Get started <ArrowRight/></Link></Button>
       <Button asChild variant="outline" size="lg"><Link to="/dashboard">Explore dashboard</Link></Button>
      </div>
    </div>
    <figure className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
      <img src="/textile-mill.png" alt="Rows of yarn cones in a textile spinning mill" className="aspect-[4/3] w-full object-cover sm:aspect-[16/10] lg:aspect-[4/3]" width="1672" height="1005"/>
      <figcaption className="flex flex-wrap justify-between gap-2 border-t px-4 py-3 text-xs text-muted-foreground"><span>Textile production and supply chains</span><span>Illustrative industry photograph</span></figcaption>
    </figure>
   </section>
   <section id="capabilities" className="border-y bg-card">
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-8 sm:py-14">
      <h2 className="text-2xl font-semibold">One workspace for market decisions</h2>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
       {features.map(({icon:Icon,title,description})=><article className="min-w-0 rounded-lg border p-5" key={title}><Icon className="mb-4 h-6 w-6 text-primary" strokeWidth={1.8}/><h3 className="text-base font-semibold">{title}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p></article>)}
      </div>
    </div>
   </section>
   <section className="mx-auto max-w-7xl px-4 py-10 sm:px-8 sm:py-14">
    <div className="flex flex-col justify-between gap-5 rounded-lg bg-[#142D40] px-6 py-7 text-white sm:flex-row sm:items-center sm:p-8">
      <div><h2 className="text-xl font-semibold sm:text-2xl">Start exploring textile market data.</h2><p className="mt-2 text-sm text-slate-300">Sign in to access the TexIntel workspace.</p></div>
      <Button asChild className="shrink-0 bg-[#087F8C] text-white hover:bg-[#096f79]" size="lg"><Link to="/auth">Open workspace <ArrowRight/></Link></Button>
    </div>
   </section>
  </main>
  <footer className="border-t bg-card"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-6 sm:px-8"><Logo size="sm"/><p className="text-xs text-muted-foreground">© {new Date().getFullYear()} TexIntel</p></div></footer>
 </div>
}
