import { verifyOwnerSession } from "../../../ai/auth.js";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const clean=(v,n)=>String(v??"").trim().slice(0,n);
export async function onRequest({request,env}){
 if(!await verifyOwnerSession(request,env))return json({error:"Authentication required."},401);
 if(request.method!=="POST"||request.headers.get("Origin")!==new URL(request.url).origin)return json({error:"Request not allowed."},403);
 try{
  const b=await request.json(),lat=Number(b.latitude),lon=Number(b.longitude);
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat < -90||lat > 90||lon < -180||lon > 180)return json({error:"Enter valid latitude (-90 to 90) and longitude (-180 to 180)."},400);
  const site=clean(b.site_name,160)||"Unnamed site",area=clean(b.area,80)||"Not provided",purpose=clean(b.purpose,500)||"Land / farm planning";
  const u=new URL("https://api.open-meteo.com/v1/forecast");
  u.search=new URLSearchParams({latitude:String(lat),longitude:String(lon),forecast_days:"7",timezone:"auto",daily:"temperature_2m_max,temperature_2m_min,precipitation_sum,et0_fao_evapotranspiration"});
  const r=await fetch(u,{headers:{"accept":"application/json"}});
  if(!r.ok)return json({error:"Weather provider temporarily unavailable. Please retry later."},502);
  const weather=await r.json(),d=weather.daily||{};
  const rain=(d.precipitation_sum||[]).reduce((a,v)=>a+(Number(v)||0),0),temps=(d.temperature_2m_max||[]).filter(Number.isFinite);
  const avgMax=temps.length?temps.reduce((a,v)=>a+v,0)/temps.length:null,et=(d.et0_fao_evapotranspiration||[]).reduce((a,v)=>a+(Number(v)||0),0);
  const flags=[];
  if(rain<10)flags.push("Low forecast rainfall over the next 7 days: check irrigation or water-storage plans.");
  if(avgMax!==null&&avgMax>=35)flags.push("High daytime heat forecast: assess heat stress, planting timing, mulch and young-plant protection.");
  if(rain>=80)flags.push("Heavy rainfall forecast: inspect drainage, erosion and safe access before field work.");
  if(!flags.length)flags.push("No simple rainfall/heat alert triggered by this short forecast. This is not a full site-risk clearance.");
  return json({assessment:{site,area,purpose,coordinates:{latitude:lat,longitude:lon},generated_at:new Date().toISOString(),provider:"Open-Meteo forecast API",forecast_days:7,total_forecast_rain_mm:Math.round(rain*10)/10,mean_daily_max_temp_c:avgMax===null?null:Math.round(avgMax*10)/10,total_reference_et0_mm:Math.round(et*10)/10,dates:d.time||[],daily_max_c:d.temperature_2m_max||[],daily_min_c:d.temperature_2m_min||[],daily_rain_mm:d.precipitation_sum||[],daily_et0_mm:d.et0_fao_evapotranspiration||[],risk_flags:flags,field_checks:["Confirm coordinates and site boundary on a map; this point forecast may not represent the whole farm.","Conduct soil texture, depth, pH, salinity/EC and organic matter tests at representative locations.","Check infiltration, drainage, slope, erosion, groundwater and seasonal water availability on site.","Record existing vegetation, shade, exposure, pests and local land-use constraints.","Confirm species suitability and planting calendar with local agronomist / horticulture guidance.","Treat weather forecast and reference ET0 as indicative; plan irrigation using crop, soil and local measurements."],limitations:["Weather forecast is short-range and model-based, not long-term climate normals.","SoilGrids point API is currently paused by ISRIC; no soil property values are included.","No lab soil test, satellite image analysis, crop model, AI diagnosis, yield prediction or profit estimate was performed.","This is an initial planning aid, not a professional agronomic recommendation or guarantee."]}});
 }catch(e){return json({error:"Assessment could not be completed. Please retry or check the site coordinates."},500);}
}