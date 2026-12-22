import "./admin.css";
import { AdminProvider } from "@/context/AdminContext";
export default function Layout({children}:{children:React.ReactNode}) {
 return <div className="rok-admin"><AdminProvider>{children}</AdminProvider></div>;
}
