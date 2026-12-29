import { verifyOwnerSession } from "../../../ai/auth.js";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const clean=(v,n)=>String(v??"").trim().slice(0,n);
const statuses=new Set(["draft","owner_review","approved","delivered"]);
export async function onRequest({request,env}){
 if(!await verifyOwnerSession(request,env))return json({error:"Authentication required."},401);
 if(request.method!=="GET"&&request.headers.get("Origin")!==new URL(request.url).origin)return json({error:"Request not allowed."},403);
 if(!env.DB)return json({error:"Database is not configured."},503);
 const url=new URL(request.url);
 try{
  if(request.method==="GET"){
   const id=url.searchParams.get("id"),projectId=url.searchParams.get("project_id");
   if(id){const report=await env.DB.prepare("SELECT * FROM service_reports WHERE id=?").bind(id).first();return report?json({report}):json({error:"Report not found."},404);}
   let q="SELECT r.*,p.project_name,p.service_type FROM service_reports r JOIN service_projects p ON p.id=r.project_id";
   const args=[];if(projectId){q+=" WHERE r.project_id=?";args.push(projectId);}q+=" ORDER BY r.updated_at DESC LIMIT 200";
   const result=await env.DB.prepare(q).bind(...args).all();return json({reports:result.results||[]});
  }
  if(request.method==="POST"){
   const b=await request.json(),projectId=clean(b.project_id,80),title=clean(b.report_title,180),content=clean(b.report_content,20000);
   if(!projectId||!title||!content)return json({error:"Choose a project and provide a report title and draft content."},400);
   const p=await env.DB.prepare("SELECT id FROM service_projects WHERE id=?").bind(projectId).first();if(!p)return json({error:"Project not found."},404);
   const id=crypto.randomUUID(),now=new Date().toISOString();
   await env.DB.prepare("INSERT INTO service_reports(id,project_id,report_type,report_title,report_content,report_status,source_notes,limitations,created_at,updated_at) VALUES(?,?,?,?,?,'draft',?,?,?,?)").bind(id,projectId,clean(b.report_type,60)||"project_summary",title,content,clean(b.source_notes,5000)||null,clean(b.limitations,5000)||null,now,now).run();
   await env.DB.prepare("UPDATE service_projects SET status='report_draft',updated_at=? WHERE id=? AND status IN ('draft','intake_complete','in_review')").bind(now,projectId).run();
   return json({success:true,id},201);
  }
  if(request.method==="PATCH"){
   const id=url.searchParams.get("id");if(!id)return json({error:"Report ID required."},400);const b=await request.json(),fields=["report_title","report_content","report_status","source_notes","limitations"],sets=[],vals=[];
   for(const f of fields)if(Object.hasOwn(b,f)){let v=b[f];if(f==="report_status"&&!statuses.has(v))return json({error:"Invalid report status."},400);v=clean(v,f==="report_content"?20000:5000);sets.push(f+"=?");vals.push(v||null);}
   if(!sets.length)return json({error:"No editable fields supplied."},400);sets.push("updated_at=?");vals.push(new Date().toISOString(),id);
   const r=await env.DB.prepare("UPDATE service_reports SET "+sets.join(",")+" WHERE id=?").bind(...vals).run();return r.meta.changes?json({success:true}):json({error:"Report not found."},404);
  }
  return json({error:"Method not allowed."},405);
 }catch(e){return json({error:"Could not complete report request. Confirm the service_reports table exists in the development database."},500);}
}