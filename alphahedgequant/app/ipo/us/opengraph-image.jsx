import {ogCard,OG_SIZE} from "@/lib/ogCard";
export const runtime="nodejs";
export const size=OG_SIZE;
export const contentType="image/png";
export const alt="US IPO tracker";
export default function Image(){return ogCard({kicker:"US IPOS",title:"US IPOs: what priced, how they traded, and what is coming",facts:[["Source","SEC filings"],["Debut","Day-1 return"],["Pipeline","Filed, not priced"]],foot:"alphahedgequant.com/ipo/us"});}
