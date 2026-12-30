import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import NewsCard from "@/components/NewsCard";
import GlassCard from "@/components/GlassCard";
import PageHeader from "@/components/PageHeader";
import { marketNews } from "@/data/sampleData";
import { useState } from "react";
import { toast } from "sonner";
const categories=["All",...Array.from(new Set(marketNews.map(n=>n.category)))];
export default function News(){
 const [selectedCategory,setSelectedCategory]=useState("All");
 const [searchQuery,setSearchQuery]=useState("");
 const [isSubscribing,setIsSubscribing]=useState(false);
 const [email,setEmail]=useState("");
 const handleSubscribe=async()=>{
   if(!email||!email.includes("@")){toast.error("Please enter a valid email address");return;}
   setIsSubscribing(true);await new Promise(resolve=>setTimeout(resolve,1500));toast.info("Demo subscription completed. Email delivery is not connected.");setEmail("");setIsSubscribing(false);
 };
 const filteredNews=marketNews.filter(n=>(selectedCategory==="All"||n.category===selectedCategory)&&(n.title.toLowerCase().includes(searchQuery.toLowerCase())||n.summary.toLowerCase().includes(searchQuery.toLowerCase())));
 return <div className="page-stack">
  <PageHeader title="Market news" description="Browse textile industry topics and market updates."/>
  <GlassCard className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><label htmlFor="news-search" className="font-semibold">Search news</label><span className="text-xs text-muted-foreground">{filteredNews.length} articles · Sample content</span></div>
    <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"/><Input id="news-search" placeholder="Search news..." className="pl-10" value={searchQuery} onChange={e=>setSearchQuery(e.target.value)}/></div>
    <div className="flex flex-wrap gap-2" aria-label="News categories">{categories.map(c=><Button key={c} size="sm" variant={selectedCategory===c?"default":"outline"} aria-pressed={selectedCategory===c} onClick={()=>setSelectedCategory(c)}>{c}</Button>)}</div>
  </GlassCard>
  <p className="text-xs text-muted-foreground">These are preloaded demonstration articles, not a live or verified news feed.</p>
  {filteredNews.length?<><GlassCard className="border-l-4 border-l-primary">
    <span className="text-xs font-semibold text-primary">{filteredNews[0].category} · Featured</span><h2 className="mt-3 text-xl font-semibold break-words sm:text-2xl">{filteredNews[0].title}</h2><p className="mt-3 max-w-3xl text-muted-foreground leading-6">{filteredNews[0].summary}</p><p className="mt-4 text-xs text-muted-foreground">{filteredNews[0].source} · {filteredNews[0].date}</p>
   </GlassCard><div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">{filteredNews.slice(1).map(n=><NewsCard key={n.id} {...n}/>)}</div></>:<GlassCard className="text-center py-12"><p className="font-semibold">No matching articles</p><p className="text-muted-foreground mt-2">Try another search or category.</p><Button variant="outline" className="mt-4" onClick={()=>{setSearchQuery("");setSelectedCategory("All")}}>Clear filters</Button></GlassCard>}
  <GlassCard><h2 className="section-title">Newsletter</h2><p className="mt-2 text-sm text-muted-foreground">Try the subscription form. Email delivery is not yet connected.</p><form className="mt-4 flex flex-col gap-3 sm:flex-row" onSubmit={e=>{e.preventDefault();void handleSubscribe()}}><Input type="email" aria-label="Newsletter email address" placeholder="Your email address" className="min-w-0 sm:max-w-sm" value={email} onChange={e=>setEmail(e.target.value)}/><Button type="submit" loading={isSubscribing}>Subscribe</Button></form></GlassCard>
 </div>
}
