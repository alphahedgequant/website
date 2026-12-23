import {ogCard,OG_SIZE} from "@/lib/ogCard";
export const runtime="nodejs";
export const size=OG_SIZE;
export const contentType="image/png";
export const alt="Indian IPO dates, expected listing premium and listing data";
export default function Image(){return ogCard({kicker:"INDIAN IPOS",title:"Every NSE and BSE IPO: dates, price bands and listing gains",facts:[["Boards","Mainboard + SME"],["Calendar","Subscribe free"],["Listings","Actual vs expected"]],foot:"alphahedgequant.com/ipo"});}
