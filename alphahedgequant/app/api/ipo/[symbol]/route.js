import {normalizeIpo} from "@/lib/ipoFeed.mjs";
import {verifiedIpoReference} from "@/lib/ipoVerifiedEvents.mjs";
import {storedIpos} from "@/lib/ipoSnapshotServer.mjs";
import {demandScore} from "@/lib/ipoDemand.mjs";
import {premiumModel,expectedPremium} from "@/lib/ipoPremiumServer.mjs";
import {ipoDB,ensureIpoTables} from "@/lib/ipoStore.mjs";
import {nseIssueSubs} from "@/lib/nseIpoFetch.mjs";
import {gmpHistoryFor} from "@/lib/gmpFetch.mjs";
// IPO detail gateway for the same attributed GMP provider used by the list.
// The detail page never accepts arbitrary external URLs.
export const runtime="nodejs";
export const revalidate=60;
const n=x=>x===null||x===undefined||x===""?null:Number.isFinite(Number(x))?Number(x):null;
// Issue details NSE publishes for the issue (lot, size, face value, lead managers, registrar, prospectus) fill any gaps.
function withIssue(ipo,stored){
  if(!stored)return ipo;
  const i=stored.issue||{};
  if(ipo.lotSize==null&&n(stored.lotSize)!==null)ipo.lotSize=n(stored.lotSize);
  if(n(stored.minimumInvestment)!==null&&(ipo.minAmount==null||stored.minimumLots>1))ipo.minAmount=n(stored.minimumInvestment);
  ipo.minLots=stored.minimumLots>1?stored.minimumLots:null;
  if(ipo.issueSize==null&&n(stored.issueSize)!==null)ipo.issueSize=n(stored.issueSize);
  ipo.faceValue=ipo.faceValue??(n(i.faceValue)!==null?"₹"+n(i.faceValue):null);
  ipo.saleType=ipo.saleType??i.issueType??null;
  ipo.leadManagers=ipo.leadManagers??i.leadManagers??null;
  ipo.registrar=ipo.registrar??i.registrar??null;
  if(i.rhpUrl&&!ipo.prospectus){ipo.prospectus=i.rhpUrl;ipo.prospectusLabel="Red herring prospectus (NSE)";}
  return ipo;
}
// AHQ demand score from the subscription figures shown on the page (no GMP input).
function ahqDemandOf(ipo){
 const d=demandScore(ipo?.subscription||{},ipo?.type);
 return d?{...d,final:ipo.status!=="open"&&ipo.status!=="upcoming"}:null;
}
export async function GET(_req,{params}) {
  const pmodel=await premiumModel().catch(()=>null);
  const {symbol}=await params;
  const slug=String(symbol||"");
  if(!/^[a-z0-9][a-z0-9-]{1,119}$/.test(slug))return Response.json({ok:false,error:"Invalid IPO identifier"},{status:400});
  // Stored merged record (NSE + Xflot): current status, dates and subscription; the only record for NSE-only issues.
  let stored=null;
  try{stored=(await storedIpos()).get(slug)||null;}catch{stored=null;}
  let nseSubs=[],igHistory=[];
  {const sql=ipoDB();if(sql){try{await ensureIpoTables(sql);
   if(stored?.nseSymbol)nseSubs=await nseIssueSubs(sql,stored.nseSymbol,stored.nseSeries);
   if(stored?.gmpSource==="InvestorGain")igHistory=await gmpHistoryFor(sql,stored.name);
  }catch{}}}
  const nseSub=key=>n(nseSubs.find(z=>z.category===key)?.timesSub);
  const fromStored=()=>{
    const ipo={
      name:stored.name,symbol:stored.symbol,type:stored.segment,status:stored.status,priceBand:stored.priceBand,
      issuePrice:stored.issuePrice,lotSize:null,minAmount:null,issueSize:null,
      openDate:stored.open,closeDate:stored.close,allotmentDate:null,listingDate:stored.listingDate,
      listingPrice:stored.listingPrice,listingGain:stored.listingGain,listingSource:stored.listingSource||null,
      subscription:{qib:nseSub("QIB"),nii:nseSub("NII"),retail:nseSub("RETAIL"),total:n(stored.subscription)},
      gmp:n(stored.gmp)!==null&&!stored.gmpDisputed?{price:n(stored.gmp),percentage:n(stored.gmpPct)}:null,gmpHistory:igHistory,
      gmpSource:stored.gmpSource||null,gmpAt:stored.gmpAt||null,
      gmpDisputed:Boolean(stored.gmpDisputed),gmpSources:stored.gmpSources??null,gmpSpread:stored.gmpSpread??null,
      dateAdjusted:stored.dateAdjusted,statusReason:stored.statusReason,priceSuspect:stored.priceSuspect,
      source:stored.source||"NSE",sourceUrl:stored.source==="NSE"?"https://www.nseindia.com/market-data/all-upcoming-issues-ipo":"https://xflot.com/api-docs",
      about:null,strengths:null,risks:null,prospectus:null,nseInfo:"https://www.nseindia.com/market-data/all-upcoming-issues-ipo"
    };
    if(n(stored.lotSize)!==null){ipo.lotSize=n(stored.lotSize);ipo.minAmount=n(stored.minimumInvestment);}
    if(n(stored.issueSize)!==null)ipo.issueSize=n(stored.issueSize);
    withIssue(ipo,stored);
    ipo.ahqDemand=ahqDemandOf(ipo);ipo.ahqPremium=expectedPremium(pmodel,ipo,ipo.subscription?.qib??null);return Response.json({ok:true,ipo,source:ipo.source,disclaimer:"Stored issue record (NSE dates and demand; GMP is unofficial). The subscription total is NSE + BSE consolidated where NSE publishes it."},{headers:{"Cache-Control":"public, s-maxage=60, stale-while-revalidate=30"}});
  };
  if(stored&&stored.source==="NSE")return fromStored();
  try {
    const res=await fetch("https://www.xflot.com/api/public/market/ipos/"+encodeURIComponent(slug),{next:{revalidate:60},signal:AbortSignal.timeout(10000),headers:{Accept:"application/json"}});
    if(!res.ok)throw Error("Provider unavailable");
    const data=await res.json();
    if(!data.ok||!data.ipo)throw Error("IPO data unavailable");
    const x=data.ipo, normalized=normalizeIpo({...data.ipo,slug}), price=normalized.issuePrice;
    const gmp=normalized.gmp;
    const subs=Array.isArray(x.subs)?x.subs:[];
    const sub=key=>n(subs.find(z=>String(z.category).toUpperCase()===key)?.timesSub);
    const ipo={
      name:normalized.name, symbol:normalized.symbol, type:normalized.segment,status:normalized.status,
      priceBand:normalized.priceBand,
      issuePrice:price,lotSize:normalized.lotSize,minAmount:normalized.minimumInvestment,issueSize:normalized.issueSize,
      openDate:normalized.open,closeDate:normalized.close,
      allotmentDate:normalized.allotmentDate,listingDate:normalized.listingDate,
      listingPrice:stored?.listingSource?stored.listingPrice:normalized.listingPrice,listingGain:stored?.listingSource?stored.listingGain:normalized.listingGain,listingSource:stored?.listingSource||null,
      subscription:{qib:sub("QIB"),nii:sub("NII"),retail:sub("RETAIL"),total:sub("TOTAL")??n(x.lastSubX)},
      gmp:gmp!=null?{price:gmp,percentage:normalized.gmpPct}:null,
      gmpHistory:Array.isArray(x.gmp)?x.gmp.slice(-30).map(v=>({date:v.observedAt,premium:n(v.gmp),source:v.source||null})):[],
      gmpDisputed:normalized.gmpDisputed,gmpSources:normalized.gmpSources,gmpSpread:normalized.gmpSpread,
      dateAdjusted:normalized.dateAdjusted,statusReason:normalized.statusReason,priceSuspect:normalized.priceSuspect,
      source:stored?.nseSymbol?"Xflot + NSE":"Xflot",sourceUrl:"https://xflot.com/api-docs",
      about:null,strengths:null,risks:null,prospectus:verifiedIpoReference(slug)?.sourceUrl||null,nseInfo:"https://www.nseindia.com/market-data/all-upcoming-issues-ipo"
    };
    if(stored?.nseSymbol){
      // Xflot stopped updating in late Nov 2026: status, dates and demand come from the merged NSE record.
      Object.assign(ipo,{status:stored.status,priceBand:stored.priceBand??ipo.priceBand,issuePrice:stored.issuePrice??ipo.issuePrice,
        openDate:stored.open??ipo.openDate,closeDate:stored.close??ipo.closeDate,listingDate:stored.listingDate??ipo.listingDate,
        listingPrice:ipo.listingPrice??stored.listingPrice,listingGain:ipo.listingGain??stored.listingGain});
      if(nseSubs.length)ipo.subscription={qib:nseSub("QIB"),nii:nseSub("NII"),retail:nseSub("RETAIL"),total:n(stored.subscription)??ipo.subscription.total};
      else if(n(stored.subscription)!==null)ipo.subscription.total=n(stored.subscription);
      // Live GMP for issues not yet listed comes from InvestorGain (Xflot's is stale).
      if(stored.gmpSource==="InvestorGain"){ipo.gmp=n(stored.gmp)!==null?{price:n(stored.gmp),percentage:n(stored.gmpPct)}:null;ipo.gmpHistory=igHistory;ipo.gmpSource="InvestorGain";ipo.gmpAt=stored.gmpAt||null;ipo.gmpDisputed=false;ipo.gmpSources=null;ipo.gmpSpread=null;}
    }
    withIssue(ipo,stored);
    ipo.ahqDemand=ahqDemandOf(ipo);ipo.ahqPremium=expectedPremium(pmodel,ipo,ipo.subscription?.qib??null);return Response.json({ok:true,ipo,source:ipo.source,disclaimer:data.disclaimer||"GMP is unofficial and cannot guarantee listing performance."},{headers:{"Cache-Control":"public, s-maxage=60, stale-while-revalidate=30"}});
  }catch(e){
    // The GMP provider's detail call failed: serve the stored merged record rather than an error page.
    if(stored)return fromStored();
    return Response.json({ok:false,error:"IPO details are temporarily unavailable."},{status:503,headers:{"Cache-Control":"no-store"}});}
}