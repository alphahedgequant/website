import {ogCard,OG_SIZE} from "@/lib/ogCard";
export const runtime="nodejs";
export const size=OG_SIZE;
export const contentType="image/png";
export const alt="US insider buying and selling from SEC Form 4";
export default function Image(){return ogCard({kicker:"TRUST TRACKER",title:"What US insiders are buying and selling, and whether it paid off",facts:[["Source","SEC Form 4"],["Signals","Cluster buys"],["Returns","Since filing"]],foot:"alphahedgequant.com/tracker/us-insiders"});}
