// NSE public-issue data (current, upcoming and past issues) turned into rows in the same raw shape
// as the Xflot list, then merged with Xflot by issuer name. Pure functions only (no network) so they
// can be tested. Nothing is synthesised: fields NSE does not publish stay null.
import {ipoIssuerKey,numberOrNull} from "./ipoFeed.mjs";

const MONTHS={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
/** "03-Dec-2026" / "03-DEC-2026" → "2026-12-03"; anything else → null. */
export function nseDay(s){
 const m=/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/.exec(String(s||"").trim());
 if(!m)return null;
 const mo=MONTHS[m[2].toLowerCase()];if(!mo)return null;
 const day=`${m[3]}-${String(mo).padStart(2,"0")}-${m[1].padStart(2,"0")}`;
 const ms=Date.parse(day+"T00:00:00Z");
 return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===day?day:null;
}
/** "Rs 625 to Rs.657" → {min:625,max:657}; "Rs.114" → {min:114,max:114}; otherwise nulls. */
export function nsePriceBand(s){
 const nums=(String(s||"").replace(/,/g,"").match(/\d+(?:\.\d+)?/g)||[]).map(Number).filter(n=>n>0);
 if(nums.length===1)return {min:nums[0],max:nums[0]};
 if(nums.length===2&&nums[0]<=nums[1])return {min:nums[0],max:nums[1]};
 return {min:null,max:null};
}
const boardOf=(...vals)=>vals.some(v=>/sme/i.test(String(v||"")))?"SME":"MAINBOARD";
/** Slug in the same style as Xflot ("encubeethicals-ipo"), so a later Xflot row for the issuer matches. */
export function nseSlug(name){
 const k=String(name||"").toLowerCase().replace(/\b(limited|ltd)\b/g,"").replace(/[^a-z0-9]/g,"");
 return k?(k.slice(0,110)+"-ipo"):null;
}
const listedBy=(d,today)=>{const day=typeof d==="string"?d.slice(0,10):null;return Boolean(day&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&(!today||day<=today));};
const addDays=(day,n)=>new Date(Date.parse(day+"T00:00:00Z")+n*86400000).toISOString().slice(0,10);

/** Equity public issues only: NSE's issue lists also carry debt (NCD) public issues, which are not IPOs. */
export function isEquityIssue({series,symbol,securityType}={}){
 const s=String(series||securityType||"").trim().toUpperCase();
 if(/DEBT|NCD|BOND/.test(s))return false;
 return !/NCD/i.test(String(symbol||""));
}

/**
 * NSE payloads → raw rows. `past` is limited to issues that opened in the last `pastDays` days
 * (older ones are already in the Xflot history). Status follows NSE's own lists; buildIpoBuckets
 * still reconciles it against the dates.
 */
export function nseRows({current=[],upcoming=[],past=[]}={},today,{pastDays=120}={}){
 const out=new Map();
 const put=row=>{if(row.slug&&!out.has(row.slug))out.set(row.slug,row);};
 const base=(name,symbol,board,band,open,close)=>({
  slug:nseSlug(name),name:String(name||"").trim(),symbol:symbol?String(symbol).trim().slice(0,40):null,board,
  priceMin:band.min,priceMax:band.max,openDate:open,closeDate:close,
  lotSize:null,issueSizeCr:null,lastGmp:null,gmpDisputed:false,listingDate:null,listingPrice:null,listingGainPct:null,
  lastSubX:null,_source:"NSE"
 });
 for(const r of Array.isArray(current)?current:[]){
  const open=nseDay(r?.issueStartDate),close=nseDay(r?.issueEndDate);
  if(!r?.companyName||!open||!isEquityIssue(r))continue;
  const row=base(r.companyName,r.symbol,boardOf(r.series,r.segment),nsePriceBand(r.issuePrice),open,close);
  row.status="OPEN";
  // Consolidated (NSE + BSE) total demand; NSE-only figure as a fallback. SME rows carry neither.
  const cons=numberOrNull(r.noOfTotalMeantcons),nse=numberOrNull(r.noOfTime);
  row.lastSubX=cons!==null&&cons>=0?+cons.toFixed(2):nse!==null&&nse>=0?+nse.toFixed(2):null;
  row._nseSeries=String(r.series||"").trim().toUpperCase()||null;
  put(row);
 }
 for(const r of Array.isArray(upcoming)?upcoming:[]){
  const open=nseDay(r?.issueStartDate),close=nseDay(r?.issueEndDate);
  if(!r?.companyName||!open||!isEquityIssue(r))continue;
  const row=base(r.companyName,r.symbol,boardOf(r.series,r.segment),nsePriceBand(r.issuePrice),open,close);
  row.status="UPCOMING";
  row._nseSeries=String(r.series||"").trim().toUpperCase()||null;
  put(row);
 }
 const since=today?addDays(today,-pastDays):"0000-00-00";
 for(const r of Array.isArray(past)?past:[]){
  const name=r?.company||r?.companyName;
  const open=nseDay(r?.ipoStartDate),close=nseDay(r?.ipoEndDate),listed=nseDay(r?.listingDate);
  if(!name||!open||open<since||!isEquityIssue(r))continue;
  // NSE's past-issue "issuePrice" column does not line up with the issue (it repeats other rows' values),
  // so only the published price range is used.
  const row=base(name,r.symbol,boardOf(r.securityType),nsePriceBand(r.priceRange),open,close);
  row.listingDate=listed;
  row.status=listed&&(!today||listed<=today)?"LISTED":"CLOSED";
  put(row);
 }
 return [...out.values()];
}

/**
 * Merge NSE rows into the Xflot rows. Same issuer (exact normalised name) → one row keeping the Xflot
 * slug (its GMP history and model records hang off it); NSE wins for status, dates, price band and
 * subscription; Xflot keeps GMP, lot size, issue size and listing price. Issuers only on NSE are added.
 */
export function mergeNse(xflotRows,nse,today=null){
 const rows=Array.isArray(xflotRows)?xflotRows.map(r=>({...r})):[];
 const byKey=new Map();
 rows.forEach((r,i)=>{const k=ipoIssuerKey(r?.name);if(k&&!byKey.has(k))byKey.set(k,i);});
 // Xflot often has several rows for one issuer; all of them are updated so de-duplication keeps NSE's view.
 const allIdx=new Map();
 rows.forEach((r,i)=>{const k=ipoIssuerKey(r?.name);if(!k)return;if(!allIdx.has(k))allIdx.set(k,[]);allIdx.get(k).push(i);});
 let matched=0,added=0;
 for(const n of nse){
  const k=ipoIssuerKey(n.name);
  const idx=k?allIdx.get(k):null;
  if(idx&&idx.length){
   matched++;
   for(const i of idx){
    const x=rows[i];
    rows[i]={...x,
     // An issue that listed only on BSE has no NSE listing date; Xflot's past listing date still counts.
     status:n.status==="CLOSED"&&listedBy(n.listingDate||x.listingDate,today)?"LISTED":n.status,
     openDate:n.openDate,closeDate:n.closeDate,
     listingDate:n.listingDate||x.listingDate||null,
     priceMin:n.priceMin??x.priceMin,priceMax:n.priceMax??x.priceMax,
     lastSubX:n.lastSubX??x.lastSubX,
     listingPrice:x.listingPrice??n.listingPrice??null,
     lotSize:x.lotSize??n.lotSize??null,issueSizeCr:x.issueSizeCr??n.issueSizeCr??null,_issue:n._issue||x._issue||null,
     symbol:x.symbol||n.symbol,board:x.board||n.board,
     _nseSymbol:n.symbol,_nseSeries:n._nseSeries||null,_source:"Xflot+NSE"};
   }
  }else{
   added++;
   rows.push({...n,_nseSymbol:n.symbol});
  }
 }
 return {rows,matched,added};
}

/** NSE ipo-detail bidDetails → [{category,timesSub}] for the main categories (mainboard only). */
const CATS=[["1","QIB"],["2","NII"],["2.1","BNII (>₹10L)"],["2.2","SNII (₹2-10L)"],["3","RETAIL"],["4","EMPLOYEES"]];
export function nseCategorySubs(detail){
 const rows=Array.isArray(detail?.bidDetails)?detail.bidDetails:[];
 const out=[];
 for(const [sr,label] of CATS){
  const r=rows.find(x=>String(x?.srNo).trim()===sr);
  const t=numberOrNull(r?.noOfTime);
  if(t!==null&&t>=0)out.push({category:label,timesSub:+t.toFixed(2)});
 }
 const total=rows.find(x=>/^total$/i.test(String(x?.category||"").trim()));
 const tt=numberOrNull(total?.noOfTime);
 if(tt!==null&&tt>=0)out.push({category:"TOTAL (NSE BIDS ONLY)",timesSub:+tt.toFixed(2)});
 return out;
}

/** "Updated as on 22-Dec-2026 19:00:00" or "Updated as on 22nd December 2026 at 17:00 hrs" (IST) → ISO time, else null. */
export function nseUpdateTime(s){
 const m=String(s||"").match(/(\d{1,2})(?:st|nd|rd|th)?[-\s]([A-Za-z]{3})[A-Za-z]*[-\s](\d{4})(?:\s+at)?\s+(\d{1,2}):(\d{2})/);
 if(!m||!MONTHS[m[2].toLowerCase()])return null;
 const ms=Date.parse(`${m[3]}-${String(MONTHS[m[2].toLowerCase()]).padStart(2,"0")}-${m[1].padStart(2,"0")}T${m[4].padStart(2,"0")}:${m[5]}:00+05:30`);
 return Number.isFinite(ms)?new Date(ms).toISOString():null;
}
/**
 * NSE ipo-detail activeCat → {at, subs}: category demand from NSE and BSE bids together, with NSE's own update time.
 * SME rows come with no shares-offered figure (and a multiple of 0), so they give no categories. null when there is nothing usable.
 */
export function nseCombinedSubs(detail){
 const rows=Array.isArray(detail?.activeCat?.dataList)?detail.activeCat.dataList:[];
 const times=r=>{const off=numberOrNull(r?.noOfShareOffered),t=numberOrNull(r?.noOfTotalMeant);return off!==null&&off>0&&t!==null&&t>=0?+t.toFixed(2):null;};
 const subs=[];
 for(const [sr,label] of CATS){const t=times(rows.find(x=>String(x?.srNo).trim()===sr));if(t!==null)subs.push({category:label,timesSub:t});}
 const total=times(rows.find(x=>/^total/i.test(String(x?.category||"").trim())));
 if(total!==null)subs.push({category:"TOTAL (NSE + BSE)",timesSub:total});
 const at=nseUpdateTime(detail?.activeCat?.updateTime);
 return at&&subs.length?{at,subs}:null;
}

/**
 * Listing price from daily bars: the open of the listing-day bar, accepted only when that bar is the
 * first bar of the stock's history (so it really is the debut session) and falls on the NSE listing date.
 */
export function debutOpen(chartPayload,listingDate,{slackDays=0}={}){
 const r=chartPayload?.chart?.result?.[0];
 const ts=r?.timestamp,q=r?.indicators?.quote?.[0];
 if(!Array.isArray(ts)||!ts.length||!q||!listingDate)return null;
 const off=numberOrNull(r?.meta?.gmtoffset)??19800;
 const first=ts.findIndex((t,i)=>numberOrNull(q.open?.[i])!==null);
 if(first<0)return null;
 const day=new Date((ts[first]+off)*1000).toISOString().slice(0,10);
 if(day!==listingDate)return null;
 const firstTrade=numberOrNull(r?.meta?.firstTradeDate);
 // Yahoo gives 0 when it does not know the first trade; BSE tickers can carry a set-up date a few days early (slackDays).
 if(firstTrade!==null&&firstTrade>0&&new Date((firstTrade+off)*1000).toISOString().slice(0,10)<addDays(listingDate,-slackDays))return null;
 const open=numberOrNull(q.open[first]);
 return open!==null&&open>0?+open.toFixed(2):null;
}

const clean=v=>String(v??"").replace(/<[^>]*>/g," ").replace(/^["\s]+|["\s]+$/g,"").replace(/\s+/g," ").trim();
const firstInt=t=>{const m=String(t||"").match(/\d[\d,]*/);return m?Number(m[0].replace(/,/g,"")):null;};
const toNum=t=>Number(String(t).replace(/,/g,""));
/**
 * Issue size in ₹ crore at the upper price band, from NSE's "Issue Size" text. Handles a fresh issue stated in
 * shares or in rupees, plus an offer for sale stated in shares. Anything else (or a part it cannot read) → null.
 */
export function issueSizeCr(text,price){
 if(!text||!(price>0))return null;
 const t=String(text).toLowerCase().replace(/\s+/g," ");
 const unit={million:1e6,crore:1e7,crores:1e7,lakh:1e5,lakhs:1e5};
 let rupees=0,shares=0,parts=0;
 const freshSh=t.match(/fresh issue (?:of )?(?:up ?to )?([\d,]+) equity shares/);
 const freshAmt=t.match(/fresh issue (?:of equity shares )?(?:aggregating|of) (?:up ?to )?(?:rs\.?|₹|inr) ?([\d,]+(?:\.\d+)?) ?(million|crores?|lakhs?)/);
 const ofs=t.match(/offer for sale (?:of )?(?:up ?to )?([\d,]+) equity shares/);
 if(freshSh){shares+=toNum(freshSh[1]);parts++;}
 else if(freshAmt){rupees+=toNum(freshAmt[1])*unit[freshAmt[2]];parts++;}
 else if(/fresh issue/.test(t))return null;
 if(ofs){shares+=toNum(ofs[1]);parts++;}
 else if(/offer for sale/.test(t))return null;
 if(!parts||!Number.isFinite(rupees+shares))return null;
 return Math.round((rupees+shares*price)/1e5)/100;
}
/** Issues whose NSE detail page we read: open, then closed but not listed, then upcoming (at most 20 a run). */
export function issueInfoRows(rows){
 const rank={OPEN:0,CLOSED:1,UPCOMING:2};
 return rows.filter(r=>r?.symbol&&r.status in rank).sort((a,b)=>rank[a.status]-rank[b.status]||String(b.closeDate||"").localeCompare(String(a.closeDate||""))).slice(0,20);
}
/** NSE ipo-detail issueInfo → lot size, face value, issue type, size, lead managers, registrar, prospectus. */
export function nseIssueInfo(detail,priceMax=null){
 const list=Array.isArray(detail?.issueInfo?.dataList)?detail.issueInfo.dataList:[];
 const get=re=>{const r=list.find(x=>re.test(String(x?.title||"").trim()));const v=r?clean(r.value):"";return v||null;};
 const lot=firstInt(get(/^(lot size|bid lot)$/i)||get(/^minimum order quantity$/i));
 const fv=(get(/^face value$/i)||"").match(/(\d+(?:\.\d+)?)/);
 const rhp=get(/^red herring prospectus$/i)||get(/^prospectus$/i);
 const sizeText=get(/^issue size$/i);
 return {
  lotSize:lot>0?lot:null,faceValue:fv?Number(fv[1]):null,
  issueType:get(/^issue type$/i)?.slice(0,60)||null,
  leadManagers:get(/^book running lead managers?$/i)?.slice(0,400)||null,
  registrar:get(/^name of the registrar$/i)?.slice(0,160)||null,
  rhpUrl:rhp&&/^https:\/\/nsearchives\.nseindia\.com\/content\/ipo\/[A-Za-z0-9_.-]+$/.test(rhp)?rhp:null,
  issueSizeCr:issueSizeCr(sizeText,priceMax)
 };
}

const MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
/** "2026-12-18", "18-Dec-2026", "18-12-2026" or "18 Dec 2026" → "2026-12-18" (null when unreadable). */
export function nseDate(v){
 if(typeof v!=="string")return null;
 const s=v.trim();let m;
 if((m=s.match(/^(\d{4})-(\d{2})-(\d{2})/)))return `${m[1]}-${m[2]}-${m[3]}`;
 if((m=s.match(/^(\d{1,2})[-\s]([A-Za-z]{3})[A-Za-z]*[-\s](\d{4})$/))&&MON[m[2].toLowerCase()])return `${m[3]}-${String(MON[m[2].toLowerCase()]).padStart(2,"0")}-${m[1].padStart(2,"0")}`;
 if((m=s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/)))return `${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`;
 return null;
}
/**
 * Daily [date, open, close] bars (oldest first) from an NSE historical equity response. Accepts the older shape
 * ({data:[{CH_TIMESTAMP, CH_OPENING_PRICE, CH_CLOSING_PRICE, CH_SERIES}]}) and the newer one (an array or {data}
 * of {mtimestamp, chOpeningPrice, chClosingPrice, chSeries}). Only equity series are used: EQ, BE, BZ and the SME series SM, ST, SZ.
 */
export function nseHistoryBars(json){
 const list=Array.isArray(json)?json:Array.isArray(json?.data)?json.data:[];
 const pick=(o,re,not)=>{for(const k of Object.keys(o))if(re.test(k)&&!(not&&not.test(k)))return o[k];return undefined;};
 const n=v=>{const x=typeof v==="string"?Number(v.replace(/,/g,"")):v;return typeof x==="number"&&Number.isFinite(x)&&x>0?x:null;};
 const byDay=new Map();
 for(const o of list){
  if(!o||typeof o!=="object")continue;
  const series=pick(o,/series/i);
  if(series!==undefined&&!/^(EQ|BE|BZ|SM|ST|SZ)$/i.test(String(series).trim()))continue;
  const day=nseDate(pick(o,/^CH_TIMESTAMP$/i))||nseDate(pick(o,/timestamp|date/i,/time$|updated/i))||nseDate(pick(o,/timestamp|date/i));
  const open=n(pick(o,/open/i)),close=n(pick(o,/clos/i,/prev/i));
  if(day&&close)byDay.set(day,[day,open,close]);
 }
 return [...byDay.values()].sort((a,b)=>a[0].localeCompare(b[0]));
}
