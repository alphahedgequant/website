import {ogCard,OG_SIZE} from "@/lib/ogCard";
export const runtime="nodejs";
export const size=OG_SIZE;
export const contentType="image/png";
export const alt="Dark pool and ECN tracker, US and Europe";
export default function Image(){return ogCard({kicker:"MARKET STRUCTURE",title:"Where stocks really trade: dark pools, ECNs and exchanges",facts:[["US","FINRA + Cboe"],["Europe","Cboe Europe"],["Updated","Daily"]],foot:"alphahedgequant.com/dark-pool"});}
