import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createServerVite } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3000);
app.use(express.json());

function alfaHeaders() {
  const key = process.env.ALFA_API_KEY;
  if (!key) throw new Error("ALFA_API_KEY belum diisi di environment server.");
  return {
    "Api-Key": key,
    "x-api-key": key,
    "App-Name": process.env.ALFA_APP_NAME || "CEXP-CLOUD",
    "Platform": "ANDROID",
    "User-Agent": process.env.ALFA_USER_AGENT ||
      "Mozilla/5.0 (Linux; Android 11; Mobile) AppleWebKit/537.36 Chrome/114.0.0.0 Mobile Safari/537.36",
    "Accept": "application/json, text/plain, */*"
  };
}
function unwrap(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  for (const k of ["data","items","result","results","products","productList","list","response"]) {
    if (Array.isArray(payload[k])) return payload[k];
    if (payload[k] && typeof payload[k] === "object") {
      const nested = unwrap(payload[k]);
      if (nested.length) return nested;
    }
  }
  for (const v of Object.values(payload)) if (Array.isArray(v)) return v;
  return [];
}
function first(o, keys) {
  for (const k of keys) if (o?.[k] !== undefined && o?.[k] !== null) return o[k];
  return "";
}
function normalize(o) {
  if (!o || typeof o !== "object") return null;
  const rawOH = first(o, ["on_hand","onHand","onhand","OH","qty_on_hand","qtyOnHand"]);
  return {
    plu: String(first(o,["plu","PLU","kode_barang","itemCode"])),
    barcode: String(first(o,["barcode","Barcode","ean"])),
    description: String(first(o,["descp","description","nama_barang","productName","name"])),
    planogram: String(first(o,["planogram","Planogram","rak"])),
    onHand: rawOH === "" ? null : Number(String(rawOH).replace(/,/g,""))
  };
}
const cache = new Map();
app.get("/api/onhand", async (req,res) => {
  try {
    const storeId = String(req.query.storeId || "").trim().toUpperCase();
    const keyword = String(req.query.keyword || "").trim().toLowerCase();
    if (!/^[A-Z0-9]{3,10}$/.test(storeId)) {
      return res.status(400).json({error:"storeId wajib diisi (3–10 karakter)."});
    }
    const cacheKey = `${storeId}:${keyword}`;
    const cached = cache.get(cacheKey);
    if (cached && Date.now()-cached.at < 30000) return res.json({...cached.data,cached:true});

    // Endpoint product-list ditemukan di APK Check Expired.
    // Field ON HAND harus benar-benar dikirim oleh API; tidak dibuat/dihitung sendiri.
    const endpoint = process.env.ALFA_ONHAND_ENDPOINT ||
      "https://app.alfastore.co.id/prd/api/cex/get_product_list/";
    const url = new URL(endpoint);
    url.searchParams.set("storeId",storeId);
    const upstream = await fetch(url,{headers:alfaHeaders(),signal:AbortSignal.timeout(25000)});
    const raw = await upstream.text();
    let payload;
    try { payload=JSON.parse(raw); } catch { payload={rawPreview:raw.slice(0,500)}; }
    if (!upstream.ok) {
      return res.status(upstream.status).json({error:`Server Alfamart merespons HTTP ${upstream.status}.`,detail:payload});
    }
    const rows = unwrap(payload).map(normalize).filter(Boolean);
    const items = rows.filter(x => x.onHand !== null &&
      (!keyword || [x.plu,x.barcode,x.description,x.planogram].join(" ").toLowerCase().includes(keyword)));
    const response = {
      storeId, count:items.length, totalOnHand:items.reduce((s,x)=>s+(Number.isFinite(x.onHand)?x.onHand:0),0),
      items,
      diagnostic: items.length ? undefined :
        "Respons endpoint diterima, tetapi belum ditemukan array data dengan field on_hand. Periksa struktur respons API."
    };
    cache.set(cacheKey,{at:Date.now(),data:response});
    res.json(response);
  } catch(err) {
    res.status(502).json({error:"Gagal mengambil ON HAND.",detail:err.message});
  }
});

app.get("/api/health",(_req,res)=>res.json({status:"ok",time:new Date().toISOString()}));
if (process.env.NODE_ENV === "production") {
  app.use(express.static(path.resolve(__dirname,"dist")));
  app.get("*",(_req,res)=>res.sendFile(path.resolve(__dirname,"dist","index.html")));
} else {
  const vite = await createServerVite({server:{middlewareMode:true},appType:"spa"});
  app.use(vite.middlewares);
}
const serverInstance = app.listen(PORT,"0.0.0.0",()=>console.log(`ON HAND server listening on ${PORT}`));
serverInstance.keepAliveTimeout=65000;
serverInstance.headersTimeout=66000;
