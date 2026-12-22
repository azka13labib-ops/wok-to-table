"use client";
import type { ReactNode } from "react";
import { KopitiamProvider } from "@/context/KopitiamContext";
export default function KopitiamExperience({children}:{children:ReactNode}) {
 return <KopitiamProvider>{children}</KopitiamProvider>;
}
