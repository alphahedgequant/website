import {ogCard,OG_SIZE} from "@/lib/ogCard";
export const runtime="nodejs";
export const size=OG_SIZE;
export const contentType="image/png";
export const alt="Quant, trading and chess competitions";
export default function Image(){return ogCard({kicker:"COMPETITIONS",title:"Quant, trading, hackathon and chess competitions worldwide",facts:[["Calendar","Subscribe free"],["Deadlines","Tracked"],["Chess","Live boards"]],foot:"alphahedgequant.com/competitions"});}
