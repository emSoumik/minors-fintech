"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  PlusCircle,
  Activity,
  BarChart3,
  FileText,
} from "lucide-react";

export const navigation = [
  { name: "New Run", href: "/", icon: PlusCircle },
  { name: "Monitor", href: "/monitor", icon: Activity },
  { name: "Results", href: "/results", icon: BarChart3 },
  { name: "Paper Update", href: "/paper-update", icon: FileText },
];

export const Sidebar = () => {
  const currentPath = usePathname();
  
  return (
    <aside className="w-64 bg-stone-50 min-h-screen flex flex-col pt-8">
      {/* Brand */}
      <div className="px-6 mb-10">
        <h1 className="text-xl font-black text-stone-900 tracking-tighter leading-tight">SUBS <br/><span className="text-stone-400 font-medium text-xs tracking-widest uppercase block mt-1">Control Plane</span></h1>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 space-y-1">
        {navigation.map((item) => {
          const isActive = currentPath === item.href;
          return (
             <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold transition-all relative overflow-hidden group",
                isActive
                  ? "bg-white text-stone-900 shadow-sm border border-stone-200/50"
                  : "text-stone-500 hover:text-stone-900 hover:bg-stone-200/50 border border-transparent"
              )}
            >
              {isActive && <div className="absolute left-0 top-0 bottom-0 w-1 bg-stone-900" />}
              <item.icon
                className={cn(
                  "w-4 h-4 transition-colors",
                  isActive ? "text-stone-900" : "text-stone-400 group-hover:text-stone-600"
                )}
              />
              {item.name}
            </Link>
          );
        })}
      </nav>

      {/* User Profile */}
      <div className="p-6">
        <div className="flex items-center gap-3 bg-white p-3 rounded-2xl shadow-sm border border-stone-200">
          <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center flex-shrink-0 overflow-hidden text-xs font-extrabold text-white tracking-widest">
            {/* Avatar Placeholder */}
            AT
          </div>
          <div className="overflow-hidden">
            <p className="text-sm font-extrabold tracking-tight text-stone-900 truncate">Dr. Aris Thorne</p>
            <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400 truncate">Research Lead</p>
          </div>
        </div>
      </div>
    </aside>
  );
};
