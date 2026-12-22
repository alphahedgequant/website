// IndexNow: tells Bing, Yandex, Seznam, Naver and others (Bing also feeds ChatGPT search and DuckDuckGo) which
// pages changed, so they recrawl within hours. The key is public by design and served at /<key>.txt.
export const INDEXNOW_KEY = "93156ab0b6ab241b18d7f3aa8d7e3456";
export const HOST = "www.alphahedgequant.com";
export function indexNowBody(urls) {
  const list = [...new Set((urls || []).filter(u => typeof u === "string" && u.startsWith("https://" + HOST + "/")))].slice(0, 10000);
  return { host: HOST, key: INDEXNOW_KEY, keyLocation: "https://" + HOST + "/" + INDEXNOW_KEY + ".txt", urlList: list };
}
export async function pingIndexNow(urls) {
  const body = indexNowBody(urls);
  if (!body.urlList.length) return { sent: 0 };
  const r = await fetch("https://api.indexnow.org/indexnow", { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  return { sent: body.urlList.length, status: r.status };
}
