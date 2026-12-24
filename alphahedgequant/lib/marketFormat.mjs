// Display helpers for market pages (prices in local quote currency, market caps in USD).
const num=x=>typeof x==="number"&&Number.isFinite(x)?x:null;
export function localPrice(v,code,cur,rowCur){
 if(num(v)===null)return "—";
 if(code==="UK"&&rowCur==="GBP")return "£"+v.toLocaleString("en-GB",{minimumFractionDigits:2,maximumFractionDigits:2});
 if(code==="UK")return v.toLocaleString("en-GB",{maximumFractionDigits:1})+"p";
 if(code==="ZA")return v.toLocaleString("en-US",{maximumFractionDigits:0})+"c";
 // A few Singapore listings trade in US dollars.
 if(code==="SG"&&rowCur==="USD")return "US$"+v.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
 if(code==="ID")return cur+Math.round(v).toLocaleString("en-US");
 if(code==="KR")return cur+Math.round(v).toLocaleString("en-US");
 if(code==="JP"||code==="TW")return cur+v.toLocaleString("en-US",{maximumFractionDigits:1});
 return cur+v.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
}
export const usd=x=>{if(num(x)===null)return "—";const a=Math.abs(x);return "$"+(a>=1e12?(x/1e12).toFixed(2)+"T":a>=1e9?(x/1e9).toFixed(1)+"B":a>=1e6?(x/1e6).toFixed(0)+"M":Math.round(x).toLocaleString("en-US"));};
export const pct=(x,dp=2)=>num(x)===null?"—":(x>0?"+":"")+x.toFixed(dp)+"%";
export const level=x=>num(x)===null?"—":x.toLocaleString("en-US",{maximumFractionDigits:2});
