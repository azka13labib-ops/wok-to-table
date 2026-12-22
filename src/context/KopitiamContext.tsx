"use client";
import { useEffect, useState, type ReactNode } from "react";
import { legacyRuntime } from "@/data/legacyRuntime";
import { readAdmin, writeAdmin, subscribeAdmin } from "@/lib/adminApi";
import { submitReservation } from "@/lib/api";
import type { AdminState } from "@/types/admin";
import type { BookingForm, ReservationResult } from "@/types/kopitiam";
declare global {
 interface Window {
  kopitiamAdminState?: AdminState;
  kopitiamSubmit?: (payload: BookingForm) => Promise<ReservationResult>;
 }
}
export function KopitiamProvider({children}:{children:ReactNode}) {
 const [ready,setReady]=useState(false);
 useEffect(()=>{
  let mounted=true;
  const sync=()=>{void readAdmin().then(state=>{
   if(!mounted) return;
   window.kopitiamAdminState=state;
   window.dispatchEvent(new Event("rok-storefront-update"));
   setReady(true);
  }).catch(()=>{if(mounted)setReady(true);});};
  sync();
  const unsubscribe=subscribeAdmin(sync);
  return ()=>{mounted=false;unsubscribe();};
 },[]);
 useEffect(()=>{
  if(!ready) return;
  let mounted=true;
  window.kopitiamSubmit=async payload=>{
   const result=await submitReservation(payload, window.kopitiamAdminState?.menu);
   if(mounted && window.kopitiamAdminState) {
    const state=await readAdmin();
    await writeAdmin({...state,reservations:[{
     ...payload,code:result.bookingCode,status:"Menunggu",createdAt:new Date().toISOString()
    },...state.reservations],activity:[{
     id:result.bookingCode,message:"Reservasi baru "+result.bookingCode,at:new Date().toISOString()
    },...state.activity]});
   }
   return result;
  };
  const script=document.createElement("script");
  script.textContent=legacyRuntime;
  document.body.appendChild(script);
  return ()=>{mounted=false;script.remove();delete window.kopitiamSubmit;};
 },[ready]);
 return <>{children}</>;
}
