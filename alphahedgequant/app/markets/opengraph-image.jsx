import {ogCard,OG_SIZE} from "@/lib/ogCard";
export const runtime="nodejs";
export const size=OG_SIZE;
export const contentType="image/png";
export const alt="Global stock markets today";
export default function Image(){return ogCard({kicker:"GLOBAL MARKETS",title:"Stock markets around the world, in one place",facts:[["Markets","24"],["Asia-Pacific","10"],["Europe","8"],["Americas, Middle East, Africa","6"]],foot:"alphahedgequant.com/markets"});}
