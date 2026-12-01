"use client";
import {usePathname} from "next/navigation";
export default function SitePageFrame({children}){
 const path=usePathname();
 const editorial=path==="/"||path==="/about";
 return <div key={path} data-ahq-page={editorial?"editorial":"product"} className={editorial?"ahq-page-editorial":"ahq-page-product"}>
  <div className="ahq-page-body">{children}</div>
 </div>;
}
