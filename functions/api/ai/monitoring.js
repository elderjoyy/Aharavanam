import { verifyOwnerSession } from "../../../ai/auth.js";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const clean=(v,n)=>String(v??"").trim().slice(0,n);
export async function onRequest({request,env}){
 if(!await verifyOwnerSession(request,env))return json({error:"Authentication required."},401);
 if(request.method!=="POST"||request.headers.get("Origin")!==new URL(request.url).origin)return json({error:"Request not allowed."},403);
 if(!env.DB)return json({error:"Database not configured."},503);
 try{
  const b=await request.json(),projectId=clean(b.project_id,80),observations=clean(b.observations,5000);
  if(!projectId||!observations)return json({error:"Project and observation notes are required."},400);
  const project=await env.DB.prepare("SELECT id,service_type FROM service_projects WHERE id=?").bind(projectId).first();
  if(!project)return json({error:"Project not found."},404);
  if(project.service_type!=="farm_monitoring")return json({error:"Monitoring logs are only available for Farm Intelligence projects."},400);
  const entryId=crypto.randomUUID(),now=new Date().toISOString(),date=clean(b.entry_date,20)||now.slice(0,10);
  await env.DB.prepare("INSERT INTO monitoring_entries(id,project_id,entry_date,observation_type,observations,work_completed,concerns,next_actions,photo_reference,owner_review,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
  .bind(entryId,projectId,date,clean(b.observation_type,60)||"general",observations,clean(b.work_completed,3000)||null,clean(b.concerns,3000)||null,clean(b.next_actions,3000)||null,clean(b.photo_reference,500)||null,clean(b.owner_review,3000)||null,now).run();
  await env.DB.prepare("UPDATE service_projects SET updated_at=? WHERE id=?").bind(now,projectId).run();
  return json({success:true,id:entryId},201);
 }catch(e){return json({error:"Could not save observation. Check service schema and project."},500);}
}
