import { Search, Command, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface HeaderProps {
  title: string;
  environment?: "PRODUCTION" | "STAGING" | "LOCAL";
  status?: "idle" | "active" | "error";
}

export const Header = ({ title, environment = "LOCAL", status = "idle" }: HeaderProps) => {
  return (
    <header className="h-20 bg-stone-50/90 border-b border-stone-200/50 backdrop-blur-xl flex items-center px-8 sticky top-0 z-50 justify-between shrink-0">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-stone-400 font-medium text-sm">
          <span>Simulation</span>
          <ChevronRight className="w-4 h-4" />
        </div>
        <h1 className="text-xl font-extrabold text-stone-900 tracking-tight">{title}</h1>
        <div className={cn(
          "ml-4 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest border",
          environment === "PRODUCTION" ? "bg-amber-100/50 text-amber-700 border-amber-200" : 
          environment === "LOCAL" ? "bg-emerald-100/50 text-emerald-700 border-emerald-200" :
          "bg-stone-200/50 text-stone-700 border-stone-300"
        )}>
          {environment}
        </div>
        <div className={cn(
          "ml-2 w-2 h-2 rounded-full",
          status === "active" ? "bg-emerald-500 animate-pulse outline outline-emerald-500/20" :
          status === "error" ? "bg-rose-500 animate-pulse" : "bg-stone-300"
        )} />
      </div>

      <div className="flex items-center gap-4">
        <button className="flex items-center gap-2 bg-white border border-stone-200 px-4 py-2 rounded-xl text-sm font-medium text-stone-400 hover:text-stone-900 transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-stone-900 focus:border-transparent w-64 group">
           <Search className="w-4 h-4 group-hover:text-stone-900 transition-colors" />
           <span>Search anything...</span>
           <div className="ml-auto flex items-center gap-1 font-sans text-xs">
             <Command className="w-3 h-3" />K
           </div>
        </button>
      </div>
    </header>
  );
};
