"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { readAdmin, writeAdmin, resetAdmin, subscribeAdmin } from "@/lib/adminApi";
import type { AdminState, AdminUIState } from "@/types/admin";
interface AdminContextValue {
 state: AdminState | null; ui: AdminUIState; setUi: (ui: AdminUIState)=>void;
 update: (change: (state: AdminState)=>AdminState)=>Promise<void>; reset: ()=>Promise<void>;
}
const AdminContext=createContext<AdminContextValue | null>(null);
export function AdminProvider({children}:{children:ReactNode}) {
 const [state,setState]=useState<AdminState|null>(null);
 const [ui,setUi]=useState<AdminUIState>({tab:"overview",theme:"night"});
 useEffect(()=>{
  let mounted=true;
  const sync=()=>{void readAdmin().then(s=>{if(mounted)setState(s);}).catch(()=>{});};
  sync(); const unsubscribe=subscribeAdmin(sync);
  return ()=>{mounted=false;unsubscribe();};
 },[]);
 const update=async(change:(s:AdminState)=>AdminState)=>{const latest=await readAdmin();await writeAdmin(change(latest));};
 const reset=async()=>{await resetAdmin();};
 return <AdminContext.Provider value={{state,ui,setUi,update,reset}}>{children}</AdminContext.Provider>;
}
export function useAdmin() {
 const context=useContext(AdminContext); if(!context) throw new Error("AdminProvider required"); return context;
}
